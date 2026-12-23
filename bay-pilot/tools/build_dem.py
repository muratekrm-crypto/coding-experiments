import sys
from common import *; from pack import *
import rasterio, numpy as np, cv2, duckdb, shapely, time
from shapely import wkb
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_origin
from rasterio.enums import Resampling
import concurrent.futures as cf
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY='5',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_CACHEMAX='500')
G={'hi':(-12288,-12288,3073,4096,8,.1),'core':(-24576,-24576,3585,3585,16,.25),'far':(-131072,-131072,2049,2049,128,1.)}
def src(name):
    fn=f'raw/g_{name}.npy'
    if os.path.exists(fn): return np.load(fn)
    x0,z0,w,h,s,_=G[name]
    if name=='far': a=np.load('raw/dem_far.npy')
    else:
        tr=from_origin(LON0+(x0-s/2)/MLON,LAT0-(z0-s/2)/MLAT,s/MLON,s/MLAT); a=np.full((h,w),-9999,np.float32)
        def one(t):
            with rasterio.open(f"/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/{t}/USGS_13_{t}.tif") as ds, WarpedVRT(ds,crs='EPSG:4269',transform=tr,width=w,height=h,resampling=Resampling.cubic if s<10 else Resampling.average,nodata=-9999) as v: return v.read(1)
        with cf.ThreadPoolExecutor(4) as ex:
            for d in ex.map(one,['n38w123','n39w123','n38w122','n39w122']): m=(d>-9000)&(a<-9000); a[m]=d[m]
    np.save(fn,a); return a
def to_xz(g): return shapely.transform(g,lambda a: np.stack([(a[:,0]-LON0)*MLON,-(a[:,1]-LAT0)*MLAT],1))
def polys(g): return [g] if g.geom_type=='Polygon' else [q for q in getattr(g,'geoms',[]) if q.geom_type=='Polygon']
def fill(img,g,v,x0,z0,s):
    for p in polys(g):
        cv2.fillPoly(img,[np.round((np.asarray(r.coords)-[x0,z0])/s*16).astype(np.int32) for r in [p.exterior,*p.interiors]],v,shift=4)
c=duckdb.connect()
LK=('lake','reservoir','water','river','canal')
def layers(far):
    f='raw/ov_water_far.parquet' if far else 'raw/ov_water.parquet'
    sea=[];lake=[]
    for st,cl,b in c.execute(f"select subtype,class,wkb from '{f}'").fetchall():
        g=to_xz(wkb.loads(b))
        if g.geom_type not in('Polygon','MultiPolygon'): continue
        if st=='ocean': sea.append(g)
        elif (st in LK or cl in('pond','lagoon')) and cl not in('drain','ditch','wastewater','basin') and g.area>(2e5 if far else 2500): lake.append(g)
    return sea,lake
def build(name):
    t=time.time(); x0,z0,w,h,s,q=G[name]; a=src(name).copy(); far=name=='far'; a[a<-9000]=0
    sea,lake=layers(far)
    ms=np.zeros((h,w),np.uint8)
    for g in sea: fill(ms,g,1,x0,z0,s)
    if not far:
        for b, in c.execute("select wkb from 'raw/ov_infrastructure.parquet' where class in('pier','breakwater','groyne')").fetchall():
            g=to_xz(wkb.loads(b)); 
            if g.geom_type in('Polygon','MultiPolygon') and g.area>1500: fill(ms,g,2,x0,z0,s)
    else: ms[(np.abs(a)<.01)&(cv2.erode((np.abs(a)<.01).astype(np.uint8),np.ones((5,5)))>0)]=1
    land=ms!=1; a[land]=np.maximum(a[land],.6); a[ms==1]=0; a[ms==2]=np.maximum(a[ms==2],3.)
    ml=np.zeros((h,w),np.int32); n=0
    for g in lake:
        x,y,X,Y=g.bounds
        if X<x0 or Y<z0 or x>x0+w*s or y>z0+h*s: continue
        i0=max(0,int((x-x0)/s)-1); i1=min(w,int((X-x0)/s)+2); j0=max(0,int((y-z0)/s)-1); j1=min(h,int((Y-z0)/s)+2)
        m=np.zeros((j1-j0,i1-i0),np.uint8); fill(m,g,1,x0+i0*s,z0+j0*s,s); m&=(ms[j0:j1,i0:i1]==0).astype(np.uint8)
        if m.sum()<2: continue
        lv=np.percentile(a[j0:j1,i0:i1][m>0],20); a[j0:j1,i0:i1][m>0]=lv; ml[j0:j1,i0:i1][m>0]=1; n+=1
    # runways: longitudinal smooth profile, blended into surroundings
    if not far:
        xs=x0+np.arange(w)*s; zs=z0+np.arange(h)*s
        for ref,wd,b in c.execute("select source_tags['ref'],source_tags['width'],wkb from 'raw/ov_infrastructure.parquet' where class in('runway','taxiway','taxilane') order by class desc").fetchall():
            g=to_xz(wkb.loads(b))
            if g.geom_type!='LineString' or g.length<30: continue
            half=float(wd or 25)/2; R=half+90
            x,y,X,Y=g.bounds; i0=max(0,int((x-R-x0)/s)); i1=min(w,int((X+R-x0)/s)+1); j0=max(0,int((y-R-z0)/s)); j1=min(h,int((Y+R-z0)/s)+1)
            if i1<=i0 or j1<=j0: continue
            P=np.asarray(g.coords); ds=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; k=max(8,int(ds[-1]/12)); u=np.linspace(0,ds[-1],k)
            px=np.interp(u,ds,P[:,0]); pz=np.interp(u,ds,P[:,1])
            hv=cv2.remap(a,((px-x0)/s).astype(np.float32),((pz-z0)/s).astype(np.float32),cv2.INTER_LINEAR).ravel()
            if hv.max()>200 or hv.max()-hv.min()>25: continue
            sg=max(1,min(k//3,30)); ker=np.hanning(2*sg+3); ker/=ker.sum(); hv=np.convolve(np.pad(np.maximum(hv,1.5),sg+1,mode='edge'),ker,'valid')
            Xg,Zg=np.meshgrid(xs[i0:i1],zs[j0:j1]); best=np.full(Xg.shape,1e9); hh=np.zeros(Xg.shape)
            for A in range(k-1):
                dx,dz=px[A+1]-px[A],pz[A+1]-pz[A]; L=dx*dx+dz*dz+1e-9
                T=np.clip(((Xg-px[A])*dx+(Zg-pz[A])*dz)/L,0,1); D=np.hypot(Xg-px[A]-T*dx,Zg-pz[A]-T*dz); m=D<best; best[m]=D[m]; hh[m]=(hv[A]+(hv[A+1]-hv[A])*T)[m]
            W=np.clip(1-(best-half-14)/60,0,1); W=W*W*(3-2*W); W[ms[j0:j1,i0:i1]==1]=0
            sub=a[j0:j1,i0:i1]; sub[:]=sub*(1-W)+hh*W
    np.save(f'raw/final_{name}.npy',a.astype(np.float32)); np.save(f'raw/final_{name}_w.npy',((ms==1)|(ml>0)).astype(np.uint8))
    qv=np.round(a/q).astype(np.int64); qv=np.clip(qv+100,0,65535)
    sz=png_bytes(f'out/dem_{name}.png',height_planes(qv)); print(name,a.shape,'lakes',n,'max',a.max(),'png KB',sz//1024,round(time.time()-t),'s',flush=True)
build(sys.argv[1])
