# Meta/WRI 1 m canopy height -> 8 m cells: max height, cover, best quadrant
import sys
from common import *
import numpy as np, rasterio, math
from rasterio.windows import Window
from rasterio.enums import Resampling
import concurrent.futures as cf
for k in('AWS_ACCESS_KEY_ID','AWS_SECRET_ACCESS_KEY'): os.environ.pop(k,None)
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY='6',GDAL_HTTP_RETRY_DELAY='1',GDAL_CACHEMAX='300',GDAL_HTTP_MULTIPLEX='YES',GDAL_HTTP_VERSION='2',CPL_VSIL_CURL_CHUNK_SIZE='1048576')
QS=['023010230','023010221','023010212','023010203']; URL='/vsicurl/https://dataforgood-fb-data.s3.amazonaws.com/forests/v1/alsgedi_global_v6_float/chm/%s.tif'
R=6378137.0
def mx(x): return math.radians(LON0+x/MLON)*R
def my(z): return math.log(math.tan(math.pi/4+math.radians(LAT0-z/MLAT)/2))*R
B={}
for q in QS:
    with rasterio.open(URL%q) as d: B[q]=(d.bounds.left,d.bounds.top,d.res[0],d.width,d.height)
def tile(fx,fz):
    fn=f'raw/chm/{fx}_{fz}.npz'
    if os.path.exists(fn): return
    x0,z0=fx*8192,fz*8192; n=2048   # 4 m sub-cells
    ex=np.array([mx(x0+i*4) for i in range(n+1)]); ez=np.array([my(z0+j*4) for j in range(n+1)])
    m=np.zeros((n,n),np.uint8); c=np.zeros((n,n),np.uint8)
    for q,(L,T,r,W,H) in B.items():
        ci=(ex-L)/r; ri=(T-ez)/r
        if ci[-1]<=0 or ci[0]>=W or ri[-1]<=0 or ri[0]>=H: continue
        ci=np.clip(np.round(ci),0,W).astype(int); ri=np.clip(np.round(ri),0,H).astype(int)
        with rasterio.open(URL%q) as d: a=d.read(1,window=Window(ci[0],ri[0],ci[-1]-ci[0],ri[-1]-ri[0]))
        if a.size==0: continue
        uc,ic=np.unique(ci[:-1],return_index=True); ur,ir=np.unique(ri[:-1],return_index=True)
        okc=uc<ci[-1]; okr=ur<ri[-1]; uc,ic=uc[okc],ic[okc]; ur,ir=ur[okr],ir[okr]
        M=np.maximum.reduceat(np.maximum.reduceat(a,ur-ri[0],0),uc-ci[0],1)
        t=(a>=3).astype(np.uint8); C=np.add.reduceat(np.add.reduceat(t,ur-ri[0],0,dtype=np.uint8),uc-ci[0],1,dtype=np.uint8)
        # indices of first sub-cell for each unique source column (clipped edges collapse to one)
        jc=np.searchsorted(ci[:-1],uc,'right')-1; jr=np.searchsorted(ri[:-1],ur,'right')-1
        m[np.ix_(jr,jc)]=np.maximum(m[np.ix_(jr,jc)],M); c[np.ix_(jr,jc)]=np.maximum(c[np.ix_(jr,jc)],C)
    np.savez_compressed(fn,m=m,c=c); print(fx,fz,round(time.time()-T0),m.max(),round(float((m>=3).mean()),3),flush=True)
if __name__=='__main__':
    T0=time.time(); k,n=int(sys.argv[1]),int(sys.argv[2])
    idx=json.load(open('out/bld/index.json')); L=sorted({(a,b) for a in range(-3,4) for b in range(-3,4)}); 
    L=[t for t in L if os.path.exists(f'raw/img/4_{t[0]*8192}_{t[1]*8192}.npy')]
    with cf.ThreadPoolExecutor(2) as ex: list(ex.map(lambda t: tile(*t),L[k::n]))
    print('done',round(time.time()-T0))
