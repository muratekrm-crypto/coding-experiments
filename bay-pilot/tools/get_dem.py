# USGS 3DEP 1/3 arc-second heights -> the coarse grid that reaches the horizon (128 m)
import sys
from common import *
import rasterio, numpy as np, time
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_origin
from rasterio.enums import Resampling
from rasterio.merge import merge
import concurrent.futures as cf
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY='5',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_CACHEMAX='1024')
B="/vsicurl/https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/{t}/USGS_13_{t}.tif"
def grid(name,x0,z0,w,h,step,tiles,rs):
    # sample at cell centres i*step (vertex-registered grid)
    lon0,lat0=LON0+(x0-step/2)/MLON, LAT0-(z0-step/2)/MLAT
    tr=from_origin(lon0,lat0,step/MLON,step/MLAT)
    out=np.full((h,w),-9999,np.float32)
    def one(t):
        try: ds=rasterio.open(B.format(t=t))
        except Exception as e: print("skip",t); return np.full((h,w),-9999,np.float32)
        with ds:
            with WarpedVRT(ds,crs='EPSG:4269',transform=tr,width=w,height=h,resampling=rs,nodata=-9999,src_nodata=ds.nodata) as v:
                return v.read(1)
    with cf.ThreadPoolExecutor(6) as ex:
        for a in ex.map(one,tiles):
            m=(a>-9000)&(out<-9000); out[m]=a[m]
    np.save(f'raw/dem_{name}.npy',out); print(name,out.shape,'nodata',(out<-9000).mean().round(3),out[out>-9000].min(),out.max(),flush=True)
t=time.time()
grid('far',-131072,-131072,2049,2049,128,[f'n{a}w{b}' for a in (37,38,39,40) for b in (121,122,123,124)],Resampling.average)
print(round(time.time()-t),'s')
