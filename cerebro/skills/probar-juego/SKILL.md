---
name: probar-juego
description: Prueba el juego o la tienda de Limphoria en un navegador real (Playwright) en modo celular y PC, con capturas. Úsala después de cada cambio y antes de publicar.
---

# Probar en el navegador

1. **Servidor local** desde la raíz del repositorio:
   ```bash
   nohup python3 -m http.server 8765 >/dev/null 2>&1 &
   ```
   Tienda: http://localhost:8765/tienda/ · Juego: http://localhost:8765/juego/?calidad=baja
2. **Navegador** (Playwright ya instalado, sin GPU):
   ```js
   const {chromium} = require('playwright');
   const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
   ```
   Celular horizontal: `{viewport:{width:915,height:412}, isMobile:true, hasTouch:true}`. PC: `{width:1280,height:800}`. Tienda en celular: `390×844`.
3. **Arrancar el juego**: esperar `!document.querySelector('#despegar').disabled`, hacer clic en `#despegar`, y para ir a pie `window.__juego.bajar()`.
4. **Ganchos de prueba** en `window.__juego`: `E` (partida), `J` (jugador), `ECO` y `MERCADOS` (economía), `TIGRE`, `MOTOS`, `RAP` (camioneta), `altura(x,z)`, `abrirMercado(m)`, etc. `window.__camFija = [x,y,z, mirarX,mirarY,mirarZ]` fija la cámara para una captura.
5. **Siempre** registra `pageerror` y respuestas ≥ 400; el resultado debe ser «sin errores».
6. Partida limpia: `localStorage.clear()` y recargar. El servidor sin GPU es lento (pocos cuadros por segundo): usa esperas generosas.
7. Mira las capturas tú mismo antes de decir que algo funciona.
