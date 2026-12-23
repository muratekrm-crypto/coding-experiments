# NAIP mosaic helper: read region (game metres) at given resolution
import sys
from common import *
import rasterio, numpy as np, threading
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_origin
from rasterio.enums import Resampling
import concurrent.futures as cf
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MULTIPLEX='YES',GDAL_HTTP_MAX_RETRY='6',GDAL_HTTP_RETRY_DELAY='1',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_CACHEMAX='300',CPL_VSIL_CURL_CACHE_SIZE='67108864',GDAL_HTTP_VERSION='2')
_idx={}
def index(years):
    k=tuple(years)
    if k not in _idx:
        fn=f"raw/naip_index_{'_'.join(map(str,k))}.json"
        if os.path.exists(fn): _idx[k]=json.load(open(fn))
        else:
            a,b=xz2ll(-25600,33800),xz2ll(33800,-25600)
            _idx[k]=search([a[1],a[0],b[1],b[0]],list(k)); json.dump(_idx[k],open(fn,'w'))
    return _idx[k]
def region(x0,z0,w,h,res,years=(2024,),threads=8,rs=Resampling.average):
    """returns uint8 (4,h,w); first listed year wins"""
    lon0,lat0=LON0+x0/MLON,LAT0-z0/MLAT
    lon1,lat1=LON0+(x0+w*res)/MLON,LAT0-(z0+h*res)/MLAT
    tr=from_origin(lon0,lat0,res/MLON,res/MLAT)
    ovl=-1
    while 0.6*2**(ovl+2)<=res*0.8 and ovl<4: ovl+=1
    out=np.zeros((4,h,w),np.uint8); lock=threading.Lock()
    for y in years:
        if (out.max(0)>0).all(): break
        fs=[f for f in index([y]) if f[3][0]<lon1 and f[3][2]>lon0 and f[3][1]<lat0 and f[3][3]>lat1]
        def one(f):
            # sub window only
            bx=f[3]; c0=max(0,int((bx[0]-lon0)*MLON/res)-2); c1=min(w,int((bx[2]-lon0)*MLON/res)+3); r0=max(0,int((lat0-bx[3])*MLAT/res)-2); r1=min(h,int((lat0-bx[1])*MLAT/res)+3)
            if c1<=c0 or r1<=r0: return
            for a in range(4):
                try:
                    kw={} if ovl<0 else dict(overview_level=ovl)
                    with rasterio.open('/vsicurl/'+f[2]+'?'+token(),**kw) as ds:
                        t2=from_origin(lon0+c0*res/MLON,lat0-r0*res/MLAT,res/MLON,res/MLAT)
                        with WarpedVRT(ds,crs='EPSG:4326',transform=t2,width=c1-c0,height=r1-r0,resampling=rs) as v: d=v.read()
                    break
                except Exception as e: err=e; time.sleep(1.5)
            else: print('fail',f[0],repr(err)[:150],flush=True); return
            with lock:
                o=out[:,r0:r1,c0:c1]; m=(d.max(0)>0)&(o.max(0)==0); o[:,m]=d[:,m]
        with cf.ThreadPoolExecutor(threads) as ex: list(ex.map(one,fs))
    return out
