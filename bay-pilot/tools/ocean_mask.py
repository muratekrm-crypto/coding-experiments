# water mask (4 m/px, core region), lakes with levels
import sys
from common import *
import duckdb, shapely, numpy as np, cv2, time, pickle
from shapely import wkb
t=time.time()
X0=Z0=-24576; N=14336; R=4.0
c=duckdb.connect()
W=c.execute("select subtype,class,name,wkb from 'raw/ov_water.parquet'").fetchall()
P=c.execute("select class,wkb from 'raw/ov_infrastructure.parquet' where class in ('pier','breakwater','groyne')").fetchall()
def to_xz(g): return shapely.transform(g,lambda a: np.stack([(a[:,0]-LON0)*MLON,-(a[:,1]-LAT0)*MLAT],1))
sh=4
def fill(img,g,v):
    g=[g] if g.geom_type=='Polygon' else [q for q in getattr(g,'geoms',[]) if q.geom_type=='Polygon']
    for p in g:
        rings=[np.round((np.asarray(r.coords)-[X0,Z0])/R*(1<<sh)).astype(np.int32) for r in [p.exterior,*p.interiors]]
        cv2.fillPoly(img,rings,v,lineType=cv2.LINE_8,shift=sh)
mask=np.zeros((N,N),np.uint8); lakes=[]
keep={('ocean','ocean'),('physical','bay'),('physical','strait')}
info=[]
for st,cl,nm,b in W:
    g=to_xz(wkb.loads(b)); 
    if g.geom_type not in('Polygon','MultiPolygon'): continue
    if (st,cl) in keep or st=='ocean': info.append((st,cl,nm,round(g.area/1e6,2)));
    if st in('ocean',): fill(mask,g,255)
print(sorted(info,key=lambda a:-a[3])[:20])
cv2.imwrite('out/water_ocean.png',cv2.resize(mask,(1000,1000),interpolation=cv2.INTER_AREA)); np.save('raw/mask_ocean.npy',mask)
print(round(time.time()-t),'s', mask.mean()/255)
