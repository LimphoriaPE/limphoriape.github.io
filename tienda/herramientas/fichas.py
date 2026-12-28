#!/usr/bin/env python3
"""Genera las fichas de producto de Limphoria Black: /caramelo/ y /chocolate-italiano/."""
import os

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')  # la carpeta tienda/
BASE = 'https://limphoriape.github.io/tienda/'

FICHAS = [
    dict(id='caramelo', slug='caramelo', nombre='Caramelo', tueste='Tostado medio', sabor='Caramelo',
         texto='Llega dulce y amable: caramelo y miel, un toque cítrico que despierta y un final a nuez tostada que se queda, limpio, después de cada sorbo.',
         chips=['Caramelo y miel', 'Nuez tostada', 'Toque cítrico', 'Acidez brillante'],
         nace='Lo tostamos sin prisa, entre 9 y 11 minutos, hasta 220 °C. El grano pasa del verde al dorado y, justo después del primer crack, lo detenemos en su punto dulce: los azúcares se caramelizan sin quemarse y el grano queda marrón castaño, seco al tacto, sin aceites.',
         aroma='Al abrir la bolsa sube un aroma floral y dulce, con algo de nuez y de caramelo recién hecho.',
         taza=[('Sabor','Equilibrado y dulce, como un caramelo claro que se deshace despacio.'),('Acidez','Brillante y limpia, con un toque cítrico o de fruta roja que despierta.'),('Cuerpo','Medio: ni ligero ni pesado, se siente amable en la boca.'),('Final','Limpio y largo, con recuerdo a miel y frutos secos.')],
         ideal=[('sol','Domingos sin alarma'), ('charla','Charlas que se alargan'), ('sonrisa','Sonreír sin motivo'), ('corazon','Abrazos con aroma a caramelo')],
         proc=[('v60','Método','V60'), ('gota','Método','Filtrado'), ('molido_m','Molienda','Media')],
         metodo='Filtrado y V60',
         lema='Caramelo se prepara como se escucha una buena historia: sin prisa, dejando que cada nota tome su turno.',
         pasos=[('Muele en el momento','Molido medio, con textura de arena gruesa. En ese instante se abre su aroma floral y dulce.'),
                ('Despierta el café','Humedécelo apenas y espera unos segundos: lo verás inflarse y respirar. Es el café saludándote.'),
                ('Vierte en calma','En V60 o filtro, en círculos lentos. El caramelo y la nuez tostada aparecen a su propio ritmo.'),
                ('Saborea despacio','Dulzor, un brillo cítrico y un final limpio que se queda. Así se descubren todas sus notas.')],
         acento='#f4f4f2', color_grano='radial-gradient(70% 70% at 35% 30%,#b77a45,#7a4723 60%,#4a2a15)',
         kpis=[('Tueste','9–11','min'),('Temperatura','210–220','°C'),('Grano','','Marrón castaño')],
         curva=[(0,100),(3,150),(6,185),(8,200),(10,215),(11,220)],
         radar=[('Acidez',.8),('Dulzor',.85),('Complejidad',.85),('Final',.75),('Amargor',.3),('Cuerpo',.55)],
         barras=[('Caramelo y miel',90),('Nuez tostada',70),('Cítrico y frutal',55),('Floral',40),('Ahumado',8)],
         otro=dict(slug='chocolate-italiano', nombre='Chocolate italiano', tueste='Tostado oscuro')),
    dict(id='chocolate', slug='chocolate-italiano', nombre='Chocolate italiano', tueste='Tostado oscuro', sabor='Chocolate italiano',
         texto='Profundo e intenso: chocolate amargo y cacao puro, un fondo de toffee oscuro y un susurro de madera ahumada. Denso, envolvente, con alma de espresso italiano.',
         chips=['Cacao puro', 'Toffee oscuro', 'Madera ahumada', 'Cuerpo denso'],
         nace='Lo llevamos más lejos: entre 12 y 15 minutos, hasta 250 °C. Pasa el primer crack, llega el segundo, y los aceites suben a la superficie hasta dejar el grano casi negro y brillante. El tueste toma la palabra y regala su fuerza.',
         aroma='Al abrir la bolsa llega un aroma ahumado y profundo, a cacao puro, con un fondo de tabaco y madera.',
         taza=[('Sabor','Intenso: chocolate amargo y toffee oscuro, con un amargor que manda.'),('Acidez','Casi imperceptible: el tueste la apaga y deja una taza redonda.'),('Cuerpo','Alto y denso, envolvente, de los que llenan la boca.'),('Final','Largo y persistente, con notas ahumadas que se quedan.')],
         ideal=[('rayo','Lunes en modo héroe'), ('foco','Ideas brillantes a las 7 a. m.'), ('nota','Bailar mientras se prepara'), ('sube','Arrancar el día con todo')],
         proc=[('taza','Método','Espresso italiano'), ('moka','Método','Moka'), ('molido_f','Molienda','Fina')],
         metodo='Espresso italiano y moka',
         lema='Chocolate italiano nació para el espresso: toda su intensidad, concentrada en unos pocos segundos.',
         pasos=[('Muele fino','Para espresso, molido fino como azúcar impalpable; para moka, apenas un punto más grueso.'),
                ('Compacta con firmeza','Un apisonado parejo y seguro: la base de una extracción redonda y sin amargor áspero.'),
                ('Extrae y observa','Una crema densa, color avellana oscuro, que anuncia lo que viene: cacao puro.'),
                ('Disfruta la intensidad','Cuerpo denso, toffee oscuro y un final largo y ahumado. Un sorbo que despierta.')],
         acento='#f4f4f2', color_grano='radial-gradient(70% 70% at 35% 30%,#4a3326,#1c120d 60%,#0b0706)',
         kpis=[('Tueste','12–15','min'),('Temperatura','240–250','°C'),('Grano','','Casi negro, con aceites')],
         curva=[(0,100),(3,150),(6,185),(8,200),(11,230),(13,245),(15,250)],
         radar=[('Acidez',.1),('Dulzor',.3),('Complejidad',.5),('Final',.9),('Amargor',.95),('Cuerpo',1)],
         barras=[('Cacao puro',95),('Toffee oscuro',80),('Madera ahumada',75),('Tabaco y especias',60),('Frutal',5)],
         otro=dict(slug='caramelo', nombre='Caramelo', tueste='Tostado medio')),
]

PLANTILLA = r'''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Limphoria Black {nombre} · {tueste} | Limphoria</title>
<meta name="description" content="Limphoria Black {nombre}: café Arábica de Canchaque, Huancabamba, {tueste_min}, en bolsa de 250 g con cierre zip. Pídelo por WhatsApp.">
<link rel="canonical" href="{base}{slug}/">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta property="og:type" content="product">
<meta property="og:url" content="{base}{slug}/">
<meta property="og:site_name" content="Limphoria">
<meta property="og:title" content="Limphoria Black {nombre}">
<meta property="og:description" content="Café Arábica de Canchaque, {tueste_min}. Bolsa de 250 g.">
<meta property="og:image" content="{base}img/bolsa-noche.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0a0a0a">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" href="../iconos/taza.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="../iconos/taza-apple-180.png">
<link rel="manifest" href="../manifest.webmanifest">
<meta name="apple-mobile-web-app-title" content="Limphoria">
<script>addEventListener('beforeinstallprompt',function(e){{e.preventDefault()}});</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Overlock:wght@400;700;900&family=Jost:wght@300;400;500&family=Bodoni+Moda:ital,opsz,wght@1,6..96,400&display=swap" rel="stylesheet">
<script type="application/ld+json">
{{"@context":"https://schema.org","@type":"Product","name":"Limphoria Black {nombre}","brand":{{"@type":"Brand","name":"Limphoria"}},"image":"{base}img/bolsa-noche.jpg","description":"Café Arábica de Canchaque (Huancabamba, Piura, Perú), {tueste_min}. Bolsa de 250 g con cierre zip.","url":"{base}{slug}/"}}
</script>
<style>
:root{{--acento:{acento};--noche:#0a0a0a;--grano:#141414;--hueso:#f4f4f2;--hueso2:#a8a8a8;--desc:rgba(244,244,242,.86);--linea:rgba(255,255,255,.16);--ease:cubic-bezier(.23,1,.32,1);--titulo:Overlock,"Trebuchet MS",sans-serif}}
*{{box-sizing:border-box;min-width:0}}
[hidden]{{display:none!important}}
html{{-webkit-text-size-adjust:100%}}
body{{margin:0;background:var(--noche);color:var(--hueso);font:300 17px/1.6 Jost,"Helvetica Neue",Arial,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:clip}}
img{{display:block;max-width:100%}}
a{{color:inherit}}
:focus-visible{{outline:1px solid var(--hueso);outline-offset:4px}}
.gut{{padding-left:max(6vw,20px,env(safe-area-inset-left,0px));padding-right:max(6vw,20px,env(safe-area-inset-right,0px))}}
.nav{{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:16px;padding-top:max(22px,env(safe-area-inset-top,0px));padding-bottom:14px;background:rgba(10,10,10,.78);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}}
.marca{{display:flex;align-items:center;gap:10px;text-decoration:none}}
.logo-taza,.logo-nombre{{display:block;background:currentColor;-webkit-mask:var(--m) center/contain no-repeat;mask:var(--m) center/contain no-repeat}}
.logo-taza{{--m:url(../img/logo-taza.png);aspect-ratio:335/406;height:26px}}
.logo-nombre{{--m:url(../img/logo-nombre.png);aspect-ratio:955/218;height:19px}}
.nav-der{{display:flex;align-items:center;gap:22px;font:400 12px Jost,sans-serif;letter-spacing:.16em;text-transform:uppercase}}
.nav-der a{{text-decoration:none}}
.pedido-n{{display:inline-grid;place-items:center;min-width:24px;height:24px;margin-left:8px;border-radius:12px;background:var(--hueso);color:var(--noche);font-size:12px;font-weight:500;padding:0 7px;letter-spacing:0}}
.volver{{opacity:.8}}
@media(max-width:600px){{.volver{{display:none}}}}
.ficha{{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(28px,5vw,80px);max-width:1240px;margin:0 auto;padding-block:clamp(28px,5vw,64px) clamp(72px,10vw,140px)}}
.foto{{position:sticky;top:96px;align-self:start;margin:0;border-radius:6px;overflow:hidden;border:1px solid var(--linea);aspect-ratio:4/5;background:#000}}
.foto img{{width:100%;height:100%;object-fit:cover;object-position:50% 42%}}
.migas{{margin:0 0 22px;font:400 11px Jost,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--hueso2)}}
.migas a{{text-decoration:none}}
.migas a:hover{{color:var(--hueso)}}
.marca-p{{margin:0;font:700 clamp(20px,2vw,26px)/1 var(--titulo);color:var(--hueso2)}}
h1{{margin:8px 0 10px;font:900 clamp(52px,7vw,104px)/.92 var(--titulo);letter-spacing:-.02em}}
.tueste{{margin:0;font:400 13px Jost,sans-serif;letter-spacing:.24em;text-transform:uppercase;color:var(--desc)}}
.compra{{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin:30px 0 8px}}
.precio{{font:400 30px/1 Jost,sans-serif;font-variant-numeric:tabular-nums}}
.precio s{{font-size:18px;color:var(--hueso2);margin-right:6px;text-decoration-thickness:1px}}
.dcto{{padding:5px 10px;border-radius:999px;background:var(--hueso);color:var(--noche);font:500 12px Jost,sans-serif;letter-spacing:.08em}}
.boton{{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:0 28px;border-radius:999px;border:1px solid var(--hueso);background:var(--hueso);color:var(--noche);font:500 12px Jost,sans-serif;letter-spacing:.2em;text-transform:uppercase;cursor:pointer;transition:transform .2s var(--ease),background-color .3s var(--ease)}}
.boton:active{{transform:scale(.97)}}
.cant{{display:inline-flex;align-items:center;gap:14px}}
.cant button{{width:44px;height:44px;border-radius:50%;border:1px solid var(--linea);background:none;color:var(--hueso);font-size:20px;cursor:pointer}}
.cant output{{min-width:1.5ch;text-align:center;font-size:18px}}
.ver{{display:inline-block;margin-top:6px;font-size:14px;color:var(--hueso2);text-underline-offset:3px}}
.ver:hover{{color:var(--hueso)}}
.titulo-l{{margin:46px 0 0;font:400 12px/1 Jost,sans-serif;letter-spacing:.24em;text-transform:uppercase;color:var(--hueso2)}}
.lista{{list-style:none;margin:14px 0 0;padding:0;border-top:1px solid var(--linea)}}
.lista li{{display:flex;justify-content:space-between;gap:16px;padding:16px 0;border-bottom:1px solid var(--linea);font-size:17px;color:var(--desc)}}
.lista li span:last-child{{color:var(--hueso);text-align:right}}
.lista i{{font-family:"Bodoni Moda",serif}}
.lista .fila-precio span:last-child{{font-size:22px;font-weight:400}}
.sorbo{{margin-top:46px;padding-top:30px;border-top:1px solid var(--linea)}}
.sorbo .titulo-l{{margin:0}}
.sorbo-t{{margin:18px 0 0;max-width:30ch;font:italic 400 clamp(22px,2vw,28px)/1.4 "Bodoni Moda",serif;color:var(--hueso);text-wrap:pretty}}
.chips{{list-style:none;margin:24px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:8px}}
.chips li{{padding:8px 16px;border:1px solid var(--linea);border-radius:999px;font:400 13px Jost,sans-serif;letter-spacing:.04em;color:var(--desc)}}
.graficos{{margin-top:46px;padding-top:30px;border-top:1px solid var(--linea);display:grid;gap:34px}}
.kpis{{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}}
.kpi{{padding:16px;border:1px solid var(--linea);border-radius:10px;background:linear-gradient(180deg,rgba(255,255,255,.04),rgba(255,255,255,0))}}
.kpi small{{display:block;font:400 10px/1 Jost,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--hueso2)}}
.kpi b{{display:block;white-space:nowrap;margin-top:10px;font:400 clamp(24px,2.6vw,32px)/1 Jost,sans-serif;font-variant-numeric:tabular-nums;color:var(--hueso)}}
.kpi b em{{font-style:normal;font-size:.5em;color:var(--hueso2);margin-left:3px}}
.kpi .sw{{display:inline-block;width:30px;height:21px;border-radius:50%;transform:rotate(-24deg);vertical-align:middle;margin-right:8px}}
.kpi span{{font:300 13px/1.3 Jost,sans-serif;color:var(--desc)}}
.g{{margin:0}}
.g figcaption{{display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;margin-bottom:14px}}
.g .titulo-l{{margin:0}}
.ley{{display:flex;align-items:center;gap:8px;font:300 12px Jost,sans-serif;color:var(--hueso2)}}
.ley i{{display:inline-block;width:18px;height:0;border-top:2px solid var(--acento)}}
.ley i.l-otro{{border-top:1px dashed rgba(244,244,242,.45);margin-left:8px}}
.g svg{{display:block;width:100%;height:auto;overflow:visible}}
.g text{{font-family:Jost,sans-serif;fill:var(--hueso2);font-size:13px}}
.g svg.radar{{max-width:400px;margin:0 auto}}
.g svg.radar text{{font-size:12px}}
.eje{{stroke:rgba(255,255,255,.12);stroke-width:1}}
.zona{{fill:rgba(255,255,255,.035)}}
.zona-t{{font-size:11px!important;letter-spacing:.12em;text-transform:uppercase}}
.l-otro-p{{fill:none;stroke:rgba(244,244,242,.4);stroke-width:1.2;stroke-dasharray:4 4}}
.l-este-p{{fill:none;stroke:var(--acento);stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset 1.8s cubic-bezier(.65,0,.35,1) .2s}}
.area{{fill:url(#gradArea);opacity:0;transition:opacity 1s ease .9s}}
.punto{{fill:var(--acento);opacity:0;transition:opacity .4s ease 1.8s}}
.punto-t{{fill:var(--hueso)!important;font-size:14px!important;font-weight:500;opacity:0;transition:opacity .4s ease 1.9s}}
.g.visto .l-este-p{{stroke-dashoffset:0}}.g.visto .area,.g.visto .punto,.g.visto .punto-t{{opacity:1}}
.radar-red{{fill:none;stroke:rgba(255,255,255,.1)}}
.radar-este{{fill:var(--acento);fill-opacity:.22;stroke:var(--acento);stroke-width:2;stroke-linejoin:round;transform-origin:150px 135px;transform:scale(0);transition:transform 1.2s cubic-bezier(.23,1,.32,1) .2s}}
.g.visto .radar-este{{transform:scale(1)}}
.radar-p{{fill:var(--acento)}}
.radar-et{{fill:var(--hueso)!important;font-size:12px!important}}
.barras{{list-style:none;margin:0;padding:0;display:grid;gap:12px}}
.barras li{{display:grid;grid-template-columns:9.5em minmax(0,1fr) 2.6em;align-items:center;gap:12px;font:300 14px/1.2 Jost,sans-serif;color:var(--hueso)}}
.barras b{{position:relative;height:8px;border-radius:4px;background:rgba(255,255,255,.08);overflow:hidden}}
.barras b::after{{content:"";position:absolute;inset:0;border-radius:4px;background:linear-gradient(90deg,rgba(244,244,242,.25),var(--acento));transform-origin:left;transform:scaleX(0);transition:transform 1.2s cubic-bezier(.23,1,.32,1);transition-delay:calc(.15s + var(--i) * .09s)}}
.g.visto .barras b::after{{transform:scaleX(var(--v))}}
.barras em{{font-style:normal;text-align:right;color:var(--hueso2);font-variant-numeric:tabular-nums}}
.ideal .chips{{margin-top:14px}}
.proc-met{{margin:14px 0 0;font:900 clamp(26px,2.6vw,34px)/1.1 var(--titulo);color:var(--hueso)}}
.proc-lema{{margin:10px 0 0;max-width:44ch;font:italic 400 clamp(17px,1.5vw,20px)/1.5 "Bodoni Moda",serif;color:var(--desc)}}
.pasos{{list-style:none;margin:22px 0 0;padding:0;display:grid;gap:12px;counter-reset:paso}}
.pasos li{{counter-increment:paso;display:grid;grid-template-columns:44px minmax(0,1fr);gap:4px 16px;padding:18px;border:1px solid var(--linea);border-radius:12px;background:linear-gradient(90deg,rgba(255,255,255,.035),rgba(255,255,255,0))}}
.pasos li::before{{content:"0" counter(paso);grid-row:span 2;font:400 26px/1 Jost,sans-serif;color:var(--acento);font-variant-numeric:tabular-nums}}
.pasos b{{font:700 19px/1.2 var(--titulo);color:var(--hueso)}}
.pasos span{{font:300 15px/1.6 Jost,sans-serif;color:var(--desc)}}
.ideal,.proceso{{padding:0;border:0;background:none}}
.ideal .titulo-l,.proceso .titulo-l{{margin:0}}
.momentos,.prep{{list-style:none;margin:16px 0 0;padding:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}}
.momentos li{{display:flex;align-items:center;gap:12px;padding:14px;border-radius:12px;background:rgba(255,255,255,.035);font:400 14px/1.3 Jost,sans-serif;color:var(--hueso)}}
.ico{{flex:none;display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:color-mix(in srgb,var(--acento) 18%,transparent);color:var(--acento)}}
.ico svg{{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}}
.prep{{grid-template-columns:repeat(3,minmax(0,1fr))}}
.prep li{{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:16px 8px;border-radius:12px;background:rgba(255,255,255,.035)}}
.prep .ico{{width:48px;height:48px}}.prep .ico svg{{width:24px;height:24px}}
.prep small{{font:400 10px/1 Jost,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--hueso2)}}
.prep b{{font:700 17px/1.15 var(--titulo);color:var(--hueso)}}
.momentos li,.prep li{{opacity:0;transform:translateY(12px);transition:opacity .6s var(--ease),transform .6s var(--ease);transition-delay:calc(var(--i) * .08s)}}
.ideal.visto li,.proceso.visto li{{opacity:1;transform:none}}
@media(max-width:380px){{.momentos{{grid-template-columns:minmax(0,1fr)}}}}
@media (prefers-reduced-motion:reduce){{.momentos li,.prep li{{opacity:1;transform:none;transition:none}}}}
.fuente{{margin:0;font:300 12px/1.5 Jost,sans-serif;color:var(--hueso2)}}
@media(max-width:520px){{.kpis{{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}.kpi:last-child{{grid-column:1/-1}}.barras li{{grid-template-columns:7.6em minmax(0,1fr) 2.4em;font-size:13px}}}}
@media (prefers-reduced-motion:reduce){{.l-este-p{{stroke-dashoffset:0;transition:none}}.area,.punto,.punto-t{{opacity:1;transition:none}}.radar-este{{transform:none;transition:none}}.barras b::after{{transform:scaleX(var(--v));transition:none}}}}
.relato p{{margin:12px 0 0;max-width:46ch;font:300 17px/1.75 Jost,sans-serif;color:var(--desc)}}
.relato .titulo-l{{margin-top:38px}}
.taza{{margin:14px 0 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}}
.taza div{{padding:16px 18px;border:1px solid var(--linea);border-radius:10px}}
.taza dt{{font:400 11px/1 Jost,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--hueso2)}}
.taza dd{{margin:8px 0 0;font:300 15px/1.5 Jost,sans-serif;color:var(--hueso)}}
@media(max-width:520px){{.taza{{grid-template-columns:minmax(0,1fr)}}}}
.otro{{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-top:46px;padding:22px 24px;border:1px solid var(--linea);border-radius:10px;text-decoration:none;transition:border-color .3s var(--ease),background-color .3s var(--ease)}}
.otro:hover{{border-color:var(--hueso);background:rgba(255,255,255,.04)}}
.otro small{{display:block;font:400 11px Jost,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--hueso2)}}
.otro b{{font:700 24px/1.2 var(--titulo)}}
.otro em{{font-style:normal;font-size:22px}}
footer{{padding-block:28px 40px;border-top:1px solid var(--linea);font-size:13px;color:var(--hueso2)}}
@media(max-width:860px){{.ficha{{grid-template-columns:minmax(0,1fr)}}.foto{{position:relative;top:0;aspect-ratio:1/1}}}}
.entra{{animation:entra .9s var(--ease) both;animation-delay:var(--d,0s)}}
@keyframes entra{{from{{opacity:0;transform:translateY(18px)}}to{{opacity:1;transform:none}}}}
@media (prefers-reduced-motion:reduce){{.entra{{animation:none}}}}
</style>
</head>
<body>
<nav class="nav gut" aria-label="Principal">
  <a class="marca" href="../" aria-label="Limphoria, inicio"><span class="logo-taza" aria-hidden="true"></span><span class="logo-nombre" aria-hidden="true"></span></a>
  <div class="nav-der"><a class="volver" href="../#coleccion">← Lotes</a><a href="../?pedido=1">Pedido<span class="pedido-n" id="contador">0</span></a></div>
</nav>

<main class="ficha gut">
  <figure class="foto entra"><img src="../img/bolsa-noche.jpg" width="720" height="726" alt="Bolsa negra de café Limphoria de 250 gramos con el logo de la taza" fetchpriority="high"></figure>
  <div>
    <p class="migas entra"><a href="../#coleccion">Lotes de Limphoria</a> / Limphoria Black</p>
    <p class="marca-p entra" style="--d:.05s">Limphoria Black</p>
    <h1 class="entra" style="--d:.1s">{nombre}</h1>
    <p class="tueste entra" style="--d:.16s">{tueste} · Arábica<br>Bolsa de 250 g · cierre zip</p>

    <div class="compra entra" style="--d:.22s">
      <span class="precio"><s>18,90</s> 17,01</span><span class="dcto">−10%</span>
      <button class="boton" id="mas" type="button">Añadir al pedido</button>
      <div class="cant" id="cant" hidden><button type="button" data-d="-1" aria-label="Quitar uno">−</button><output id="n" aria-live="polite">0</output><button type="button" data-d="1" aria-label="Añadir uno">+</button></div>
    </div>
    <a class="ver entra" style="--d:.26s" href="../?pedido=1">Ver mi pedido →</a>

    <section class="sorbo entra" style="--d:.32s" aria-labelledby="t-sorbo">
      <h2 id="t-sorbo" class="titulo-l">Al primer sorbo</h2>
      <p class="sorbo-t">{texto}</p>
      <ul class="chips">{chips}</ul>
    </section>

    <section class="graficos">
      <div class="kpis">{kpis}</div>

      <figure class="g">
        <figcaption><h2 class="titulo-l">Curva de tueste</h2><span class="ley"><i class="l-este"></i>{nombre}<i class="l-otro"></i>{otro_nombre}</span></figcaption>
        {curva}
      </figure>

      <figure class="g">
        <figcaption><h2 class="titulo-l">Perfil en taza</h2><span class="ley"><i class="l-este"></i>{nombre}<i class="l-otro"></i>{otro_nombre}</span></figcaption>
        {radar}
      </figure>

      <figure class="g">
        <figcaption><h2 class="titulo-l">Intensidad de notas</h2></figcaption>
        <ul class="barras">{barras}</ul>
      </figure>

      <div class="ideal"><h2 class="titulo-l">Ideal para</h2><ul class="momentos">{ideal}</ul></div>
      <div class="proceso"><h2 class="titulo-l">Proceso de preparación</h2>
        <ul class="prep">{proc}</ul>
      </div>
      <p class="fuente">Valores típicos del {tueste_min}, según la guía de tueste de Limphoria.</p>
    </section>

    <a class="otro" href="../{otro_slug}/"><span><small>Conoce también · {otro_tueste}</small><b>{otro_nombre}</b></span><em aria-hidden="true">→</em></a>
  </div>
</main>

<footer class="gut">© 2026 Limphoria · Del descanso profundo a la energía que transforma la rutina</footer>

<script>
(() => {{
  const ID = '{id}', CLAVE = 'limphoria-pedido', VALIDOS = ['caramelo', 'chocolate'];
  let pedido = {{}};
  try {{ pedido = JSON.parse(localStorage.getItem(CLAVE)) || {{}}; }} catch (e) {{}}
  Object.keys(pedido).forEach(k => {{ if (!VALIDOS.includes(k)) delete pedido[k]; }});
  const $ = s => document.querySelector(s);
  const pintar = () => {{
    const q = pedido[ID] || 0;
    $('#mas').hidden = q > 0; $('#cant').hidden = q === 0; $('#n').textContent = q;
    $('#contador').textContent = Object.values(pedido).reduce((a, b) => a + b, 0);
  }};
  const cambiar = d => {{
    pedido[ID] = Math.min(20, Math.max(0, (pedido[ID] || 0) + d));
    if (!pedido[ID]) delete pedido[ID];
    try {{ localStorage.setItem(CLAVE, JSON.stringify(pedido)); }} catch (e) {{}}
    pintar();
  }};
  $('#mas').addEventListener('click', () => cambiar(1));
  $('#cant').addEventListener('click', e => {{ const b = e.target.closest('button[data-d]'); if (b) cambiar(+b.dataset.d); }});
  pintar();
  const io = new IntersectionObserver(es => es.forEach(e => {{ if (e.isIntersecting) {{ e.target.classList.add('visto'); io.unobserve(e.target); }} }}), {{ threshold: .3 }});
  document.querySelectorAll('.g,.proceso,.ideal').forEach(g => io.observe(g));
}})();
</script>
</body>
</html>
'''

import math
ICONOS = {
 'sol': '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 'charla': '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1.1-4.4A8 8 0 1 1 21 12z"/><path d="M9 11h.01M12 11h.01M15 11h.01"/>',
 'sonrisa': '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>',
 'corazon': '<path d="M12 20s-7-4.4-9-8.6C1.6 8.3 3.6 5 6.8 5c2 0 3.4 1.1 5.2 3 1.8-1.9 3.2-3 5.2-3 3.2 0 5.2 3.3 3.8 6.4C19 15.6 12 20 12 20z"/>',
 'rayo': '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
 'foco': '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
 'nota': '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
 'sube': '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
 'v60': '<path d="M4 5h16l-6 8h-4z"/><path d="M10 13v3M14 13v3"/><path d="M6 16h12v3a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z"/>',
 'gota': '<path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
 'molido_m': '<circle cx="7" cy="8" r="1.6"/><circle cx="14" cy="6" r="1.6"/><circle cx="18" cy="12" r="1.6"/><circle cx="10" cy="14" r="1.6"/><circle cx="6" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/>',
 'taza': '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3c0 1.5 1 1.5 1 3M12 3c0 1.5 1 1.5 1 3"/><path d="M3 21h14"/>',
 'moka': '<path d="M8 3h8l-1 7H9z"/><path d="M9 10l-2 11h10l-2-11"/><path d="M16 5h2.5l-1.5 4"/>',
 'molido_f': '<g fill="currentColor" stroke="none"><circle cx="6" cy="7" r="1"/><circle cx="10" cy="5" r="1"/><circle cx="14" cy="7" r="1"/><circle cx="18" cy="5" r="1"/><circle cx="8" cy="11" r="1"/><circle cx="12" cy="10" r="1"/><circle cx="16" cy="11" r="1"/><circle cx="6" cy="15" r="1"/><circle cx="10" cy="14" r="1"/><circle cx="14" cy="15" r="1"/><circle cx="18" cy="14" r="1"/><circle cx="8" cy="19" r="1"/><circle cx="12" cy="18" r="1"/><circle cx="16" cy="19" r="1"/></g>',
}
ico = lambda k: f'<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24">{ICONOS[k]}</svg></span>'
POR_ID = {f['id']: f for f in FICHAS}

def curva_svg(f):
    otro = next(x for x in FICHAS if x is not f)
    W, H, L, R, T, B = 600, 260, 44, 14, 16, 34
    X = lambda m: L + m / 15 * (W - L - R)
    Y = lambda c: T + (1 - (c - 90) / 170) * (H - T - B)
    camino = lambda pts: 'M' + ' L'.join(f'{X(m):.1f},{Y(c):.1f}' for m, c in pts)
    zonas = [(0, 3, 'Secado'), (3, 6, 'Maillard'), (6, 8, '1er crack')] + ([(11, 13, '2do crack')] if f['id'] == 'chocolate' else [])
    z = ''.join(f'<rect class="zona" x="{X(a):.1f}" y="{T}" width="{X(b)-X(a):.1f}" height="{H-T-B}"/><text class="zona-t" x="{(X(a)+X(b))/2:.1f}" y="{T+14}" text-anchor="middle">{n}</text>' for a, b, n in zonas)
    ejes = ''.join(f'<line class="eje" x1="{L}" x2="{W-R}" y1="{Y(c):.1f}" y2="{Y(c):.1f}"/><text x="{L-8}" y="{Y(c)+4:.1f}" text-anchor="end">{c}°</text>' for c in (100, 150, 200, 250))
    ejes += ''.join(f'<text x="{X(m):.1f}" y="{H-12}" text-anchor="middle">{m} min</text>' for m in (0, 5, 10, 15))
    pts = f['curva']; ux, uy = X(pts[-1][0]), Y(pts[-1][1])
    area = camino(pts) + f' L{ux:.1f},{H-B} L{X(0):.1f},{H-B} Z'
    return (f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="Curva de tueste: de 100 a {pts[-1][1]} grados en {pts[-1][0]} minutos">'
            f'<defs><linearGradient id="gradArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{f["acento"]}" stop-opacity=".28"/><stop offset="1" stop-color="{f["acento"]}" stop-opacity="0"/></linearGradient></defs>'
            f'{z}{ejes}<path class="area" d="{area}"/><path class="l-otro-p" d="{camino(otro["curva"])}"/>'
            f'<path class="l-este-p" pathLength="1" d="{camino(pts)}"/><circle class="punto" cx="{ux:.1f}" cy="{uy:.1f}" r="5"/>'
            f'<text class="punto-t" x="{ux-10:.1f}" y="{uy-12:.1f}" text-anchor="end">{pts[-1][1]} °C · {pts[-1][0]} min</text></svg>')

def radar_svg(f):
    otro = next(x for x in FICHAS if x is not f)
    cx, cy, R, n = 150, 135, 95, len(f['radar'])
    pt = lambda i, v: (cx + R * v * math.sin(2 * math.pi * i / n), cy - R * v * math.cos(2 * math.pi * i / n))
    poli = lambda vals: ' '.join('%.1f,%.1f' % pt(i, v) for i, v in enumerate(vals))
    red = ''.join(f'<polygon class="radar-red" points="{poli([k]*n)}"/>' for k in (.25, .5, .75, 1))
    red += ''.join(f'<line class="radar-red" x1="{cx}" y1="{cy}" x2="{pt(i,1)[0]:.1f}" y2="{pt(i,1)[1]:.1f}"/>' for i in range(n))
    et = ''
    for i, (k, v) in enumerate(f['radar']):
        x, y = pt(i, 1.2); anc = 'middle' if abs(x - cx) < 5 else ('start' if x > cx else 'end')
        et += f'<text class="radar-et" x="{x:.1f}" y="{y+4:.1f}" text-anchor="{anc}">{k}</text>'
    pts = ''.join('<circle class="radar-p" cx="%.1f" cy="%.1f" r="3"/>' % pt(i, v) for i, (k, v) in enumerate(f['radar']))
    return (f'<svg class="radar" viewBox="-10 0 320 270" role="img" aria-label="Perfil en taza: ' + ', '.join(f'{k} {round(v*10)}/10' for k, v in f['radar']) + '">'
            f'{red}<polygon class="l-otro-p" points="{poli([v for k, v in otro["radar"]])}"/><g class="radar-este"><polygon points="{poli([v for k, v in f["radar"]])}"/>{pts}</g>{et}</svg>')

for f in FICHAS:
    html = PLANTILLA.format(base=BASE, slug=f['slug'], id=f['id'], nombre=f['nombre'], tueste=f['tueste'],
                            tueste_min=f['tueste'].lower(), sabor=f['sabor'], texto=f['texto'], acento=f['acento'], proc=''.join(f'<li style="--i:{i}">{ico(k)}<small>{s}</small><b>{v}</b></li>' for i, (k, s, v) in enumerate(f['proc'])), ideal=''.join(f'<li style="--i:{i}">{ico(k)}<span>{v}</span></li>' for i, (k, v) in enumerate(f['ideal'])), curva=curva_svg(f), radar=radar_svg(f),
                            kpis=''.join(f'<div class="kpi"><small>{k}</small><b>{v}<em>{u}</em></b></div>' if v else f'<div class="kpi"><small>{k}</small><b><i class="sw" style="background:{f["color_grano"]}"></i></b><span>{u}</span></div>' for k, v, u in f['kpis']),
                            barras=''.join(f'<li><span>{k}</span><b style="--v:{v/100};--i:{i}"></b><em>{v}</em></li>' for i, (k, v) in enumerate(f['barras'])), chips=''.join(f'<li>{c}</li>' for c in f['chips']),
                            otro_slug=f['otro']['slug'], otro_nombre=f['otro']['nombre'], otro_tueste=f['otro']['tueste'])
    d = os.path.join(RAIZ, f['slug']); os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w').write(html)
    print('ok', d)
