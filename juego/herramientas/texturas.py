# Prepara las texturas del juego: fotos CC0 de Poly Haven reducidas + hojas y frutos dibujados (PNG con transparencia).
import sys, math, random
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]
FOTOS = {'pasto':'leafy_grass_Diffuse','pasto_aereo':'aerial_grass_rock_Diffuse','roca':'mossy_rock_Diffuse','tierra':'dirt_floor_Diffuse','camino':'grass_path_2_Diffuse',
 'corteza':'bark_brown_02_Diffuse','corteza_eucalipto':'eucalyptus_bark_Diffuse','adobe':'rough_plaster_brick_Diffuse','adobe_n':'rough_plaster_brick_nor_gl',
 'cal':'white_plaster_rough_01_Diffuse','teja':'clay_roof_tiles_02_Diffuse','teja_n':'clay_roof_tiles_02_nor_gl','empedrado':'cobblestone_floor_08_Diffuse',
 'deck':'wood_floor_deck_Diffuse','tablas':'brown_planks_05_Diffuse','piedra':'stacked_stone_wall_Diffuse','piedra_n':'stacked_stone_wall_nor_gl','marmol':'marble_01_Diffuse'}
for n, f in FOTOS.items():
    im = Image.open(f'{SRC}/{f}.jpg').convert('RGB').resize((512, 512), Image.LANCZOS); im.save(f'{OUT}/{n}.jpg', quality=82, optimize=True, progressive=True)
R = random.Random(7)
S = 2  # supermuestreo
def hoja(d, cx, cy, largo, ancho, ang, col, nervio=True, punta=.0):
    # contorno de hoja con dos curvas, sombreada y con nervio central
    pts = []
    for i in range(25):
        t = i / 24; w = math.sin(math.pi * t) ** (.8) * ancho * (1 - punta * t)
        pts.append((t * largo, w))
    pts += [(x, -y) for x, y in reversed(pts)]
    ca, sa = math.cos(ang), math.sin(ang)
    P = [(cx + x * ca - y * sa, cy + x * sa + y * ca) for x, y in pts]
    d.polygon(P, fill=col)
    # brillo en una mitad
    hl = tuple(min(255, int(c * 1.25)) for c in col[:3]) + (col[3],)
    P2 = [(cx + x * ca - y * sa, cy + x * sa + y * ca) for x, y in pts[:25]] + [(cx + largo * ca, cy + largo * sa), (cx, cy)]
    d.polygon(P2, fill=hl)
    if nervio:
        nc = tuple(int(c * .6) for c in col[:3]) + (255,)
        d.line([(cx, cy), (cx + largo * .95 * ca, cy + largo * .95 * sa)], fill=nc, width=max(1, int(ancho * .12)))
        for k in range(1, 6):
            t = k / 6; bx, by = cx + largo * t * ca, cy + largo * t * sa
            for s in (-1, 1):
                a2 = ang + s * .9; L = ancho * .8 * math.sin(math.pi * t)
                d.line([(bx, by), (bx + L * math.cos(a2) + largo * .08 * ca, by + L * math.sin(a2) + largo * .08 * sa)], fill=nc, width=1)
def guardar(im, n): im.resize((im.width // S, im.height // S), Image.LANCZOS).save(f'{OUT}/{n}.png', optimize=True)
def verde(base, var=25): return tuple(max(0, min(255, c + R.randint(-var, var))) for c in base) + (255,)
def racimo(n, base, largo, ancho, cantidad, frutos=None, tam=1024):
    im = Image.new('RGBA', (tam * S // 1, tam * S // 1), (0, 0, 0, 0)); d = ImageDraw.Draw(im); W = tam * S
    for i in range(cantidad):
        a = R.random() * 6.28; r = math.sqrt(R.random()) * W * .42
        cx, cy = W / 2 + math.cos(a) * r, W / 2 + math.sin(a) * r
        sh = .55 + .45 * (1 - (cy / W))  # más claro arriba
        col = verde(tuple(int(c * sh) for c in base))
        hoja(d, cx, cy, largo * S * (.7 + R.random() * .5), ancho * S * (.7 + R.random() * .4), R.random() * 6.28, col)
    if frutos:
        fc, fr, fn, alargado = frutos
        for i in range(fn):
            a = R.random() * 6.28; r = math.sqrt(R.random()) * W * .38; cx, cy = W / 2 + math.cos(a) * r, W / 2 + math.sin(a) * r
            rx, ry = fr * S, fr * S * alargado
            d.ellipse([cx - rx, cy - ry, cx + rx, cy + ry], fill=fc)
            d.ellipse([cx - rx * .55, cy - ry * .7, cx - rx * .05, cy - ry * .2], fill=tuple(min(255, c + 60) for c in fc[:3]) + (200,))
            for k in range(2): hoja(d, cx + R.uniform(-rx, rx), cy + R.uniform(-ry, ry), largo * S * .8, ancho * S * .7, R.random() * 6.28, verde(base))
    guardar(im, n)
racimo('follaje', (70, 120, 50), 70, 26, 900)
racimo('eucalipto', (110, 135, 115), 85, 14, 900)
racimo('mango', (40, 85, 35), 120, 22, 700, ((235, 160, 40, 255), 22, 40, 1.35))
racimo('naranjo', (45, 95, 40), 60, 26, 1000, ((245, 140, 20, 255), 20, 45, 1))
# rama de café: hojas grandes opuestas, brillantes, con cerezas en los nudos
def cafe():
    W = 1024 * S; im = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for rama in range(7):
        y0 = W * (.08 + rama * .13); x0 = W * .05; ang = R.uniform(-.25, .25)
        d.line([(x0, y0), (x0 + W * .9 * math.cos(ang), y0 + W * .9 * math.sin(ang))], fill=(90, 70, 45, 255), width=6 * S)
        for k in range(7):
            t = .1 + k * .13; bx, by = x0 + W * .9 * t * math.cos(ang), y0 + W * .9 * t * math.sin(ang)
            for s in (-1, 1):
                hoja(d, bx, by, R.uniform(120, 170) * S, R.uniform(36, 48) * S, ang + s * R.uniform(.9, 1.3), verde((30, 95, 35), 18), punta=.15)
            for c in range(R.randint(3, 7)):
                col = R.choice([(190, 25, 25, 255), (200, 35, 30, 255), (230, 170, 30, 255), (110, 150, 40, 255), (150, 20, 30, 255)])
                cx, cy = bx + R.uniform(-14, 14) * S, by + R.uniform(-12, 12) * S; rr = 9 * S
                d.ellipse([cx - rr, cy - rr * 1.15, cx + rr, cy + rr * 1.15], fill=col); d.ellipse([cx - rr * .5, cy - rr * .8, cx - rr * .05, cy - rr * .3], fill=(255, 220, 200, 160))
    guardar(im, 'cafe')
cafe()
# hoja de plátano grande con bordes rasgados
def platano():
    W, H = 512 * S, 1024 * S; im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    cx = W / 2
    for y in range(int(H * .02), int(H * .98), 3):
        t = y / H; w = math.sin(math.pi * t) ** .6 * W * .46
        col = (int(70 + 40 * t), int(130 + 30 * t), int(40 + 10 * t), 255)
        for s in (-1, 1):
            if R.random() < .985 or t < .1: d.line([(cx, y), (cx + s * w, y + s * 0 - 12 * S * t)], fill=col, width=4)
    for k in range(0, H, 18 * S): d.line([(cx, k), (cx - W * .45, k - 30 * S)], fill=(60, 105, 35, 90), width=2); d.line([(cx, k), (cx + W * .45, k - 30 * S)], fill=(60, 105, 35, 90), width=2)
    # rasgaduras
    for i in range(14):
        y = R.uniform(.15, .9) * H; s = R.choice((-1, 1)); d.polygon([(cx + s * 12 * S, y), (cx + s * W * .5, y - 10 * S), (cx + s * W * .5, y + 6 * S)], fill=(0, 0, 0, 0))
    d.line([(cx, 0), (cx, H)], fill=(170, 190, 110, 255), width=10 * S)
    guardar(im, 'platano')
platano()
def helecho():
    W = 1024 * S; im = Image.new('RGBA', (W // 2, W), (0, 0, 0, 0)); d = ImageDraw.Draw(im); cx = W / 4
    d.line([(cx, W), (cx, 0)], fill=(70, 80, 40, 255), width=5 * S)
    for k in range(60):
        t = k / 60; y = W * (1 - t); L = math.sin(math.pi * (t * .9 + .05)) * W * .23
        for s in (-1, 1): hoja(d, cx, y, L, 9 * S, (-math.pi / 2 + s * (math.pi / 2 - .35)), verde((55, 120, 45), 20), nervio=False)
    guardar(im, 'helecho')
helecho()
def mata():
    W, H = 256 * S, 256 * S; im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for i in range(70):
        x = R.uniform(.05, .95) * W; h = R.uniform(.45, 1) * H; c = R.randint(-25, 25)
        col = (85 + c, 140 + c + R.randint(0, 30), 45 + c, 255); bend = R.uniform(-.25, .25) * W
        pts = [(x + bend * (t ** 2), H - h * t) for t in [i / 10 for i in range(11)]]
        for j in range(10): d.line([pts[j], pts[j + 1]], fill=col, width=max(1, int((1 - j / 10) * 5 * S)))
    for i in range(6):
        x, y = R.uniform(.1, .9) * W, R.uniform(.3, .7) * H; col = R.choice([(240, 220, 80), (240, 240, 235), (220, 110, 170), (170, 120, 220)])
        for k in range(5): a = k / 5 * 6.28; d.ellipse([x + math.cos(a) * 7 * S - 5 * S, y + math.sin(a) * 7 * S - 5 * S, x + math.cos(a) * 7 * S + 5 * S, y + math.sin(a) * 7 * S + 5 * S], fill=col + (255,))
    guardar(im, 'pasto_mata')
mata()
print('listo')
