# Rendimiento base (versión 2, antes de la v3)

Medido el 3 de diciembre de 2026 con Playwright, Chromium sin GPU (render por software, SwiftShader).

**Importante:** los milisegundos por cuadro de esta tabla no representan un teléfono ni una PC reales, porque todo se dibuja en la CPU. Lo que sí es real y comparable son las **llamadas de dibujo**, los **triángulos**, las geometrías y texturas en memoria y la **memoria de JavaScript**. Esas son las cifras de referencia para comparar cada fase.

| Perfil | Calidad | Carga | Escena | Llamadas de dibujo | Triángulos | Geometrías | Texturas | Memoria JS | Cuadro (software) |
|---|---|---|---|---|---|---|---|---|---|
| Móvil bajo (844×390, CPU ×4) | `?calidad=baja` | 5,9 s | A pie en la finca | **732** | **1 354 204** | 821 | 39 | 42 MB | 917 ms |
| | | | En vuelo (350 m) | 53 | 1 304 140 | | | | 683 ms |
| Laptop (1366×768) | automática | 23 s | A pie en la finca | **730** | **4 698 664** | 818 | 51 | 73 MB | 2 683 ms |
| | | | En vuelo | 56 | 4 560 672 | | | | 2 200 ms |
| PC gamer (1920×1080) | automática | 9,3 s | A pie en la finca | **730** | **4 698 664** | 819 | 51 | 76 MB | 3 433 ms |
| | | | En vuelo | 56 | 4 560 672 | | | | 2 717 ms |

## Diagnóstico
- **Triángulos:** toda la vegetación (~60 000 plantas) se dibuja siempre, aunque esté a 10 km, porque cada especie es un solo InstancedMesh que cubre el mapa entero y no se puede recortar por cámara. En el perfil «Baja» hay 1,35 millones de triángulos; el objetivo es menos de 400 000.
- **Llamadas de dibujo:** el pueblo y la finca suman unas 700 mallas sueltas (cada casa tiene unas 8). El objetivo en «Baja» es menos de 150.
- **El círculo de pasto:** el césped es un disco de matas que la CPU recoloca cada 5 m. Al borde se nota el corte.
- **Agua:** los ríos solo están pintados en el terreno. No se puede nadar.
