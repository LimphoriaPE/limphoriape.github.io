"""Genera todos los íconos de Limphoria (tienda, juego, app de Android y favicon.ico) desde un solo dibujo: taza.svg.

Uso (desde la carpeta principal del sitio):  python3 cerebro/marca/iconos.py
Solo necesita Pillow. Para cambiar el logo, cambia taza.svg y vuelve a correrlo.

Si el dibujo cambia, cambia también el NOMBRE de los archivos (taza-… → otro) en este archivo, en los dos
manifest.webmanifest, en los index.html y en juego/sw.js: Chrome en Android solo actualiza el ícono de una
app ya instalada cuando cambia la dirección del archivo.
"""
import math, re, sys
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw

RAIZ = Path(__file__).resolve().parents[2]
NEGRO, HUESO = (10, 10, 10), (244, 244, 242)        # #0a0a0a y #f4f4f2, los colores de la marca
CHISPAS = (4, 5, 6)                                  # las tres rayitas sueltas alrededor del humo

trazo = re.search(r' d="([^"]+)"', (Path(__file__).parent / 'taza.svg').read_text()).group(1)
PIEZAS = ['M' + p for p in trazo.split('M')[1:]]


def puntos(pieza, pasos=24):
    n = [float(x) for x in re.findall(r'-?\d+(?:\.\d+)?', pieza)]
    n = list(zip(n[::2], n[1::2])); p = n[0]; r = []
    for i in range(1, len(n) - 2, 3):
        a, b, c = n[i:i + 3]
        for k in range(pasos):
            t = k / pasos; u = 1 - t
            r.append(tuple(u**3 * p[j] + 3*u*u*t * a[j] + 3*u*t*t * b[j] + t**3 * c[j] for j in (0, 1)))
        p = c
    return r


def circulo(pts):
    """Centro y radio del círculo más chico que encierra el dibujo."""
    x = sum(p[0] for p in pts) / len(pts); y = sum(p[1] for p in pts) / len(pts); paso = .5
    for _ in range(4000):
        q = max(pts, key=lambda p: math.hypot(p[0] - x, p[1] - y))
        x += (q[0] - x) * paso * .1; y += (q[1] - y) * paso * .1; paso *= .998
    return x, y, max(math.hypot(p[0] - x, p[1] - y) for p in pts)


def encuadre(chico):
    """Dibujo listo para centrar. El chico (pestañas) va sin las chispas, que a 16 px se ven como suciedad."""
    piezas = [puntos(p) for i, p in enumerate(PIEZAS) if not (chico and i in CHISPAS)]
    return piezas, circulo([q for p in piezas for q in p])


def icono(lado, ocupa, redondeo=0, chico=False, grosor=0):
    """ocupa = diámetro del dibujo entre el lado del ícono. grosor = refuerzo del trazo, en px finales."""
    s = max(4, min(16, 2048 // lado)); L = lado * s
    piezas, (cx, cy, r) = encuadre(chico)
    k = L * ocupa / (2 * r); taza = Image.new('1', (L, L))
    for p in piezas:   # xor: el hueco del asa queda abierto
        m = Image.new('1', (L, L)); q = [((x - cx) * k + L / 2, (y - cy) * k + L / 2) for x, y in p]
        ImageDraw.Draw(m).polygon(q, fill=1)
        if grosor: ImageDraw.Draw(m).line(q + q[:2], fill=1, width=round(grosor * s), joint='curve')
        taza = ImageChops.logical_xor(taza, m)
    taza = taza.convert('L').resize((lado, lado), Image.BOX)
    im = Image.composite(Image.new('RGB', (lado, lado), HUESO), Image.new('RGB', (lado, lado), NEGRO), taza)
    if redondeo:
        f = Image.new('L', (L, L)); ImageDraw.Draw(f).rounded_rectangle((0, 0, L - 1, L - 1), radius=L * redondeo, fill=255)
        im = im.convert('RGBA'); im.putalpha(f.resize((lado, lado), Image.BOX))
    return im


def svg(ocupa, redondeo, chico):
    _, (cx, cy, r) = encuadre(chico); k = 64 * ocupa / (2 * r)
    d = ''.join(p for i, p in enumerate(PIEZAS) if not (chico and i in CHISPAS))
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="{64 * redondeo:g}" fill="#0a0a0a"/>'
            f'<path transform="translate({32 - cx * k:.3f} {32 - cy * k:.3f}) scale({k:.5f})" fill="#f4f4f2" fill-rule="evenodd" d="{d}"/></svg>\n')


def frente(lado, ocupa):
    """La taza sola, con fondo transparente: capa de adelante del ícono adaptable y del ícono con el color del tema."""
    im = Image.new('RGBA', (lado, lado), HUESO + (0,)); v = icono(lado, ocupa).convert('L')
    im.putalpha(v.point(lambda x: max(0, min(255, round((x - 10) * 255 / (244 - 10))))))
    return im


def android(res):
    """Íconos y pantalla de inicio de la app. Android garantiza a la vista un círculo de 66 de los 108 dp (el 61 %)."""
    for d, k in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
        icono(round(48 * k), .80, .22).save(res / f'mipmap-{d}/ic_launcher.png', optimize=True)            # Android 7
        frente(round(108 * k), .56).save(res / f'mipmap-{d}/ic_launcher_foreground.png', optimize=True)    # Android 8 o más
    icono(512, .76).save(res / 'drawable-nodpi/splash.png', optimize=True)


def todo():
    chicos = {n: icono(n, .90, .22, True, g) for n, g in ((16, .25), (32, .2), (48, 0))}
    for carpeta in (RAIZ / 'tienda/iconos', RAIZ / 'juego/iconos'):
        carpeta.mkdir(exist_ok=True)
        icono(192, .76).save(carpeta / 'taza-192.png', optimize=True)
        icono(512, .76).save(carpeta / 'taza-512.png', optimize=True)
        # maskable: Android recorta en círculo, gota o cuadrado; todo el dibujo cabe en el 80 % central
        icono(192, .70).save(carpeta / 'taza-maskable-192.png', optimize=True)
        icono(512, .70).save(carpeta / 'taza-maskable-512.png', optimize=True)
        icono(180, .76).save(carpeta / 'taza-apple-180.png', optimize=True)   # iPhone: sin transparencia
        chicos[48].save(carpeta / 'taza-48.png', optimize=True)
        (carpeta / 'taza.svg').write_text(svg(.90, .22, True))
    (RAIZ / 'tienda/favicon.svg').write_text(svg(.90, .22, True))              # dirección antigua
    icono(512, .76).save(RAIZ / 'tienda/logo.png', optimize=True)              # logo para Google
    chicos[48].save(RAIZ / 'favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)], append_images=[chicos[16], chicos[32]])
    res = RAIZ / 'android/app/src/main/res'
    if res.exists(): android(res)


if __name__ == '__main__':
    todo(); print('listo')
