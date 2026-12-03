"""Genera los íconos de la app a partir del logo de la marca (la taza de Limphoria).

Uso (desde la carpeta juego/):  python3 herramientas/iconos.py
Para cambiar el logo, reemplaza ../img/logo-taza.png (blanco sobre transparente) y vuelve a correrlo.
"""
from PIL import Image

LOGO = '../img/logo-taza.png'
FONDO = (10, 10, 10, 255)       # #0a0a0a, color de la marca
ORO = (217, 180, 106, 255)      # #d9b46a, dorado de la marca


def icono(lado, alto_logo, redondeo=0):
    """Logo dorado centrado sobre fondo negro; alto_logo = fracción del lado que ocupa el logo."""
    mascara = Image.open(LOGO).convert('RGBA').getchannel('A')
    caja = mascara.getbbox()
    mascara = mascara.crop(caja)
    h = round(lado * alto_logo)
    w = round(mascara.width * h / mascara.height)
    mascara = mascara.resize((w, h), Image.LANCZOS)
    lienzo = Image.new('RGBA', (lado, lado), FONDO)
    if redondeo:
        fondo = Image.new('L', (lado, lado), 0)
        from PIL import ImageDraw
        ImageDraw.Draw(fondo).rounded_rectangle((0, 0, lado - 1, lado - 1), radius=round(lado * redondeo), fill=255)
        lienzo.putalpha(fondo)
    color = Image.new('RGBA', (w, h), ORO)
    lienzo.paste(color, ((lado - w) // 2, (lado - h) // 2), mascara)
    return lienzo


icono(192, .66).save('iconos/icono-192.png', optimize=True)
icono(512, .66).save('iconos/icono-512.png', optimize=True)
# maskable: el logo queda dentro de la zona segura (20% de margen por lado → ocupa el 60% central)
icono(512, .52).save('iconos/icono-maskable-512.png', optimize=True)
icono(180, .66).convert('RGB').save('iconos/apple-touch-icon.png', optimize=True)
icono(32, .8, .22).save('iconos/favicon-32.png', optimize=True)
icono(48, .8, .22).save('iconos/favicon-48.png', optimize=True)
print('listo')
