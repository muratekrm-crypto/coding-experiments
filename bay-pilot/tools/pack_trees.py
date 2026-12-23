import sys
from common import *; from pack import *
import numpy as np, cv2, duckdb, shapely, glob, re
c=duckdb.connect(); w=c.execute("select wkb from 'raw/ov_building.parquet'").fetchnumpy()['wkb']
g=shapely.from_wkb(np.array([bytes(b) for b in w],object)); g=shapely.transform(g,lambda a: np.stack([(a[:,0]-LON0)*MLON,-(a[:,1]-LAT0)*MLAT],1)); ce=shapely.get_coordinates(shapely.centroid(g)); n=1024; tot=0; idx=[]
k,nn=int(sys.argv[1]),int(sys.argv[2])
for f in sorted(glob.glob('raw/chm/*.npz'))[k::nn]:
    fx,fz=map(int,re.findall(r'(-?\d+)_(-?\d+)\.npz',f)[0]); d=np.load(f); m=d['m'].copy(); cc=d['c'].astype(np.uint16); x0,z0=fx*8192,fz*8192
    s=np.where((ce[:,0]>x0-60)&(ce[:,0]<x0+8252)&(ce[:,1]>z0-60)&(ce[:,1]<z0+8252))[0]; b=np.zeros((4096,4096),np.uint8)
    for i in s:
        for p in ([g[i]] if g[i].geom_type=='Polygon' else g[i].geoms): cv2.fillPoly(b,[np.round((np.asarray(p.exterior.coords)-[x0,z0])/2*16-8).astype(np.int32)],1,shift=4)
    B=b.reshape(2048,2,2048,2).sum((1,3))
    bad=(B>=3)|((B>=2)&(m<9)); m[bad]=0; cc[bad]=0
    M=m.reshape(n,2,n,2).max((1,3)); C=cc.reshape(n,2,n,2); cov=C.sum((1,3))/72.; q=C.transpose(0,2,1,3).reshape(n,n,4).argmax(-1).astype(np.uint8)
    t=(M>=4)&(cov>.16); h=np.clip(np.round((M.astype(int)-2)/2.2),1,15).astype(np.uint8); out=np.where(t,h|(q<<4)|((cov>.6).astype(np.uint8)<<6),0).astype(np.uint8)
    if t.sum()<20: continue
    z=png_bytes(f'out/tree/t_{fx}_{fz}.png',out.tobytes(),1024); print(fx,fz,int(t.sum()),z//1024,flush=True)
