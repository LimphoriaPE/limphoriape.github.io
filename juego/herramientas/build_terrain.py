# Genera el heightmap del juego desde los AWS Terrain Tiles (Terrarium, z13) ya descargados.
import numpy as np, math, json, sys
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
D=sys.argv[1]; OUT=sys.argv[2]
z=13;n=2**z
big=np.zeros((4*256,3*256))
for i,x in enumerate((2282,2283,2284)):
    for j,y in enumerate((4213,4214,4215,4216)):
        a=np.asarray(Image.open(f'{D}/t_{x}_{y}.png').convert('RGB')).astype(float)
        big[j*256:(j+1)*256,i*256:(i+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
lat,lon=-5.22744,-79.64509
cx=((lon+180)/360*n-2282)*256; cy=((1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n-4213)*256
mpp=40075016.686*math.cos(math.radians(lat))/(n*256)
SIZE=12000; N=257; half=SIZE/2/mpp
yy,xx=np.meshgrid(np.linspace(cy-half,cy+half,N),np.linspace(cx-half,cx+half,N),indexing='ij')
H=map_coordinates(big,[yy,xx],order=1)
H=gaussian_filter(H,.6)
cell=SIZE/(N-1)
# flujo (D8) para ríos
order=np.argsort(-H,axis=None); acc=np.ones_like(H)
for k in order:
    r,c=divmod(k,N); best=None;bd=0
    for dr in (-1,0,1):
        for dc in (-1,0,1):
            if dr==dc==0: continue
            rr,cc=r+dr,c+dc
            if 0<=rr<N and 0<=cc<N:
                d=(H[r,c]-H[rr,cc])/math.hypot(dr,dc)
                if d>bd: bd=d;best=(rr,cc)
    if best: acc[best]+=acc[r,c]
river=np.clip((np.log(acc)-math.log(60))/(math.log(4000)-math.log(60)),0,1)
gy,gx=np.gradient(H,cell); slope=np.degrees(np.arctan(np.hypot(gx,gy)))
# pueblo: pendiente baja, 1100–1700 m, cerca de agua, cerca del centro
Sm=gaussian_filter(slope,3); Rm=gaussian_filter(river,4)
dist=np.hypot(*np.meshgrid(np.arange(N)-N//2,np.arange(N)-N//2,indexing='ij'))*cell
score=-Sm+40*Rm-dist/400; score[(H<1100)|(H>1700)|(dist>2800)]=-1e9; score[:20]=score[-20:]=score[:,:20]=score[:,-20:]=-1e9
pr,pc=np.unravel_index(np.argmax(score),score.shape)
# pista: franja de ~640 m con menor variación cerca del pueblo
best=None
for ang in np.linspace(0,math.pi,24,endpoint=False):
    for dr in range(-30,31,2):
        for dc in range(-30,31,2):
            r0,c0=pr+dr,pc+dc; L=640/cell/2
            ts=np.linspace(-L,L,15); rs=r0+ts*math.sin(ang); cs=c0+ts*math.cos(ang)
            if rs.min()<5 or cs.min()<5 or rs.max()>N-6 or cs.max()>N-6: continue
            h=map_coordinates(H,[rs,cs],order=1)
            if math.hypot(dr,dc)*cell<350: continue
            cost=h.max()-h.min()+0.2*abs(h.mean()-H[pr,pc])
            if best is None or cost<best[0]: best=(cost,r0,c0,ang,h.mean())
cost,ar,ac,aang,ah=best
# aplanar pista y pueblo (corte/relleno suave)
R,C=np.meshgrid(np.arange(N),np.arange(N),indexing='ij')
u=(C-ac)*math.cos(aang)+(R-ar)*math.sin(aang); v=-(C-ac)*math.sin(aang)+(R-ar)*math.cos(aang)
L=700/cell/2; W=60/cell
m=np.clip(1-np.maximum(np.abs(u)-L,0)/4,0,1)*np.clip(1-np.maximum(np.abs(v)-W,0)/4,0,1)
H=H*(1-m)+ah*m
dp=np.hypot(R-pr,C-pc)*cell; mp=np.clip((420-dp)/180,0,1); hp=H[pr,pc]
H=H*(1-mp)+hp*mp
img=np.zeros((N,N,3),np.uint8); q=np.clip(np.round(H*10),0,65535).astype(np.uint32)
img[...,0]=q>>8; img[...,1]=q&255; img[...,2]=np.clip(river*255*(1-np.maximum(m,mp)),0,255)
Image.fromarray(img).save(f'{OUT}/heightmap.png',optimize=True)
w2=lambda r,c:[round((c-(N-1)/2)*cell,1),round((r-(N-1)/2)*cell,1)]
meta=dict(fuente='AWS Terrain Tiles (Terrarium) z13; ríos por acumulación de flujo D8 (Overpass no respondió)',centro=[lat,lon],tamano_m=SIZE,celdas=N,metro_por_celda=cell,codificacion='altura_m = (R*256+G)/10; B = río 0–255',
  min=float(H.min()),max=float(H.max()),pueblo=dict(xz=w2(pr,pc),alt=float(hp)),pista=dict(xz=w2(ar,ac),alt=float(ah),angulo=float(aang),largo=700))
json.dump(meta,open(f'{OUT}/heightmap.json','w'),ensure_ascii=False,indent=1)
print(json.dumps(meta,ensure_ascii=False))
v=((H-H.min())/(H.max()-H.min())*255).astype(np.uint8); pv=np.dstack([v,v,v]); pv[river>.3]=[60,140,230]; pv[m>.5]=[230,180,60]; pv[mp>.5]=[230,60,60]
Image.fromarray(pv).resize((514,514)).save('preview.png')
