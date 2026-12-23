# what the ground is made of, from the map: R paved (lots, yards, aprons, plazas), G mown grass, B sand, A wild scrub or wood. 14 m a pixel over the 57 km square
# python build_land.py out.png
import sys; sys.path.insert(0,'tools')
from common import *
import duckdb, shapely, numpy as np, cv2
from shapely import wkb
N=4096; SPAN=57344; O=-24576; S=N*2/SPAN; c=duckdb.connect()
def to_xz(g): return shapely.transform(g,lambda a: np.stack([(a[:,0]-LON0)*MLON,-(a[:,1]-LAT0)*MLAT],1))
L=[np.zeros((N*2,N*2),np.uint8) for _ in range(5)]   # the fifth: whole sites (a campus, a hospital, a shopping centre) of which the photo tells what is paved
def paint(ch,g,v,keep=True):
    for p in (g.geoms if hasattr(g,'geoms') else [g]):
        if p.geom_type!='Polygon': continue
        R=[np.round((np.asarray(r.coords)-O)*S*16).astype(np.int32) for r in [p.exterior,*p.interiors]]; m=L[ch]; x0,z0=np.maximum(R[0].min(0)//16-1,0); x1,z1=np.minimum(R[0].max(0)//16+2,N*2)
        if x1<=x0 or z1<=z0: continue
        t=np.zeros((z1-z0,x1-x0),np.uint8); cv2.fillPoly(t,[r-np.array([x0,z0])*16 for r in R],255,shift=4); w=m[z0:z1,x0:x1]; k=t>0; w[k]=np.maximum(w[k],v) if keep else v
def layer(f,C,line=None):
    for cl,w in c.execute(f"select class,wkb from 'raw/{f}.parquet' where class in ({','.join(repr(k) for k in C)})").fetchall():
        g=to_xz(wkb.loads(bytes(w))); g=shapely.make_valid(g) if not g.is_valid else g
        if g.geom_type in('LineString','MultiLineString','Point'):
            if not line: continue
            g=g.buffer(line)
        for ch,v in C[cl]: paint(ch,g,v)
layer('ov_land_use',{k:[(0,255)] for k in ('pedestrian','plaza','garages')})
layer('ov_land_use',{k:[(4,v)] for k,v in dict(retail=230,commercial=215,industrial=255,railway=255,highway=200,works=230,military=90,construction=120,brownfield=140,marina=160,institutional=150,hospital=190,school=110,university=110,college=110,schoolyard=230,religious=110,education=110,stadium=150,theme_park=150,clinic=200).items()})
layer('ov_infrastructure',{k:[(0,255)] for k in ('parking','parking_space','apron','bus_station','substation','pier','platform')})
layer('ov_land_use',{k:[(1,v)] for k,v in dict(pitch=255,grass=235,fairway=255,green=255,tee=255,rough=190,golf_course=200,driving_range=255,cemetery=255,grave_yard=255,park=150,recreation_ground=230,playground=120,garden=170,village_green=255,dog_park=150,school=80,university=90,college=80,meadow=120,residential=70,flowerbed=150,farmland=60).items()})
layer('ov_land',{'grass':[(1,235)],'grassland':[(1,60),(3,90)],'beach':[(2,255)],'sand':[(2,255)],'shingle':[(2,170)],'scrub':[(3,255)],'heath':[(3,230)],'shrubbery':[(3,180)],'wood':[(3,200)],'forest':[(3,200)],'wetland':[(3,60)]})
layer('ov_land_use',{'bunker':[(2,255)],'nature_reserve':[(3,90)],'state_park':[(3,120)],'national_park':[(3,90)]})
# streets and lots around houses: where many buildings stand there is no wild scrub; paved surfaces win over mown grass
P,G,B,W,Q=[cv2.resize(m,(N,N),interpolation=cv2.INTER_AREA).astype(np.float32)/255 for m in L]
# the photo tells grass, soil and trees (yellow, brown, green) from tarmac and concrete (grey): GR 1 grey, 0 grown over, -1 no photo
GR=np.full((N,N),-1,np.float32)
for j in range(7):
    for i in range(7):
        f=f'raw/img/4_{O+i*8192}_{O+j*8192}.npy'
        if not os.path.exists(f): continue
        a=np.load(f)[:3].transpose(1,2,0).astype(np.float32)+1; r,gr,b=a[...,0],a[...,1],a[...,2]; k=np.clip((b/r-.70)/.12,0,1)*np.clip(1-((gr-np.maximum(r,b))/gr-.03)/.05,0,1); k=k*k*(3-2*k)
        x0,y0=int(i*8192//14),int(j*8192//14); n=min(8192//14+2,N-x0); h=min(8192//14+2,N-y0)
        m=cv2.warpAffine(cv2.blur(k,(3,3)),np.array([[14/4,0,(x0*14-i*8192)/4+1.25],[0,14/4,(y0*14-j*8192)/4+1.25]]),(n,h),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_CONSTANT,borderValue=-1); w=GR[y0:y0+h,x0:x0+n]; ok=m>=0; w[ok]=m[ok]
print('photo for',round(float((GR>=0).mean()),3),'grey',round(float(GR[GR>=0].mean()),3))
site=cv2.blur(np.where(GR<0,1,GR),(3,3)); P=np.maximum(P,Q*np.where(site>.55,1,.08+.92*np.clip(site/.55,0,1)))
W=W*(1-P)*(1-np.clip(G*1.1-.3,0,1)); 
# airfields: nothing grows wild there. The photo tells the grass (yellow, brown, green) from tarmac and concrete (grey)
A=np.zeros((N,N),np.uint8)
for w, in c.execute("select wkb from 'raw/ov_infrastructure.parquet' where class in ('airport','international_airport','private_airport')").fetchall():
    for g in getattr((h:=to_xz(wkb.loads(bytes(w)))),'geoms',[h]):
        if g.geom_type=='Polygon': cv2.fillPoly(A,[np.round((np.asarray(g.exterior.coords)-O)*N/SPAN).astype(np.int32)],1)
print('airfields',int(A.sum())*196//10000,'ha')
t=(A>0)&(GR>=0); P[t]=np.maximum(P[t]*(GR[t]>.5),GR[t]); G[t]=1-GR[t]; W[t]=0; B[t]=0
out=np.dstack([P,G,B,W]); q=np.round(out*15).astype(np.uint8)
# land.webp: grey, four bits each: paved*16+grass, below it sand*16+scrub; land_s.webp the same at half size
from PIL import Image
grey=lambda q: np.vstack([q[...,0]*16+q[...,1],q[...,2]*16+q[...,3]]); d=os.path.dirname(sys.argv[1]) or '.'; cv2.imwrite(d+'/land_g.png',grey(q))
half=np.round(q.reshape(N//2,2,N//2,2,4).astype(np.float32).mean((1,3))).astype(np.uint8)
for n,a in (('land',q),('land_s',half)): Image.fromarray(grey(a),'L').save(f'{d}/{n}.webp',lossless=True,quality=100,method=6); print(n,os.path.getsize(f'{d}/{n}.webp')//1024,'KB')
v=np.clip(out[...,:3]*255,0,255).astype(np.uint8)[...,::-1].copy(); v[...,1]=np.maximum(v[...,1],(W*110).astype(np.uint8)); cv2.imwrite(d+'/land_view.jpg',v[1024:3072,1024:3072])
