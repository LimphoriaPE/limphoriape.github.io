# Descarga las fotos de texturas (CC0, Poly Haven) que luego prepara texturas.py.
# Uso: corre este archivo dentro de una carpeta vacía; después: python3 texturas.py <esa carpeta> ../texturas
import json,urllib.request,sys,os
A={'leafy_grass':['Diffuse'],'aerial_grass_rock':['Diffuse'],'mossy_rock':['Diffuse'],'dirt_floor':['Diffuse'],'bark_brown_02':['Diffuse'],'eucalyptus_bark':['Diffuse'],
 'rough_plaster_brick':['Diffuse'],'white_plaster_rough_01':['Diffuse'],'clay_roof_tiles_02':['Diffuse','nor_gl'],'cobblestone_floor_08':['Diffuse'],
 'wood_floor_deck':['Diffuse'],'brown_planks_05':['Diffuse'],'stacked_stone_wall':['Diffuse','nor_gl'],'marble_01':['Diffuse'],'grass_path_2':['Diffuse']}
for k,maps in A.items():
    d=json.load(urllib.request.urlopen(f'https://api.polyhaven.com/files/{k}'))
    for m in maps:
        u=d[m]['1k']['jpg']['url']; fn=f'{k}_{m}.jpg'
        if not os.path.exists(fn): urllib.request.urlretrieve(u,fn)
        print(fn,os.path.getsize(fn))
