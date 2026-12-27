# Librerías incluidas en el repo

Copiadas tal cual desde el CDN (jsdelivr) para que el juego funcione sin conexión. No editar a mano.

| Librería | Versión | Licencia |
| --- | --- | --- |
| three (núcleo + los complementos que usa el juego) | 0.160.0 | MIT (`three/LICENSE`) |
| postprocessing (lo usa n8ao) | 6.36.0 | Zlib (`postprocessing/LICENSE`) |
| jolt-physics (física de objetos sueltos; compilación `wasm` de un solo hilo, paquete npm `jolt-physics`) | 1.1.2 | MIT (`jolt/LICENSE`) |
| n8ao (sombreado de ambiente, calidad alta) | 1.8.1 | CC0 1.0 (`n8ao/LICENSE`) |

Para actualizar: cambiar la versión en el script de descarga y en el `importmap` de `index.html`, y volver a generar la lista de `sw.js`.
