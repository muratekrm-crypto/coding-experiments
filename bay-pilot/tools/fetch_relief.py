# ground heights from the 1 m laser surveys on the game's grid.  python fetch_relief.py hi|core k n
import sys
from common import *
import rasterio, numpy as np, re
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_origin
from rasterio.enums import Resampling
from pyproj import Transformer
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',GDAL_HTTP_MAX_RETRY='6',GDAL_HTTP_RETRY_DELAY='1',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_CACHEMAX='600',GDAL_HTTP_MULTIPLEX='YES',GDAL_HTTP_MERGE_CONSECUTIVE_RANGES='YES')
P='https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1m/Projects/'
# newest and sharpest first
SRC=[('CA_SanFrancisco_B23','USGS_1M_10_{}_CA_SanFrancisco_B23.tif','x54y418 x54y419 x55y418 x55y419'),
 ('CA_NoCal_Wildfires_B5b_QL1_2018','USGS_1m_{}_CA_NoCal_Wildfires_B5b_QL1_2018.tif','x53y419 x53y420 x54y419 x54y420 x55y419 x55y420'),
 ('CA_AlamedaCounty_2021_B21','USGS_1M_10_{}_CA_AlamedaCounty_2021_B21.tif','x55y419 x55y420 x56y418 x56y419 x56y420 x57y416 x57y417 x57y418 x57y419 x57y420 x58y415 x58y416 x58y417 x58y418 x58y419'),
 ('CA_CaliforniaGaps_B23','USGS_1M_10_{}_CA_CaliforniaGaps_B23.tif','x54y415 x54y416 x54y417 x54y418 x55y414 x55y415 x55y416 x55y417 x55y418 x56y414 x56y415 x56y416 x56y417 x57y415 x57y416'),
 ('CA_NoCAL_Wildfires_B5b_2018','USGS_1m_{}_CA_NoCAL_Wildfires_B5b_2018.tif','x54y418 x54y419 x55y419 x55y420 x56y419 x56y420 x57y419 x57y420 x58y418 x58y419 x58y420 x55y421 x56y421 x57y421 x58y421 x54y421'),
 ('CA_SantaClaraCounty_2020_A20','USGS_1M_10_{}_CA_SantaClaraCounty_2020_A20.tif','x56y414 x56y415 x57y414 x57y415 x57y416 x58y414 x58y415 x58y416')]
T=Transformer.from_crs('EPSG:4269','EPSG:26910',always_xy=True); _open={}
def opened(u):
    if u not in _open:
        try: _open[u]=rasterio.open('/vsicurl/'+u)
        except Exception as e: _open[u]=None; print('missing',u.split('/')[-1],str(e)[:80],flush=True)
    return _open[u]
def region(x0,z0,w,h,s):
    cx=[]; cy=[]
    for a in (x0,x0+w*s):
        for b in (z0,z0+h*s): la,lo=xz2ll(a,b); e,n=T.transform(lo,la); cx.append(e); cy.append(n)
    out=np.full((h,w),-9999,np.float32); tr=from_origin(LON0+(x0-s/2)/MLON,LAT0-(z0-s/2)/MLAT,s/MLON,s/MLAT)
    for proj,name,tiles in SRC:
        for t in tiles.split():
            m=re.match(r'x(\d+)y(\d+)',t); e0=int(m[1])*1e4; n1=int(m[2])*1e4
            if max(cx)<e0 or min(cx)>e0+1e4 or max(cy)<n1-1e4 or min(cy)>n1: continue
            if (out>-9000).all(): return out
            ds=opened(f'{P}{proj}/TIFF/'+name.format(t))
            if ds is None: continue
            for k in range(3):
                try:
                    with WarpedVRT(ds,crs='EPSG:4269',transform=tr,width=w,height=h,resampling=Resampling.average if s>1.5 else Resampling.bilinear,nodata=-9999) as v: d=v.read(1)
                    break
                except Exception as ex: d=None; time.sleep(1+k)
            if d is None: print('failed',t,x0,z0,flush=True); continue
            q=(d>-500)&(d<3000)&(out<-9000); out[q]=d[q]
    return out
if __name__=='__main__':
    kind,k,n=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); mask=np.load('raw/mask_ocean.npy',mmap_mode='r'); os.makedirs('raw/rel',exist_ok=True)
    X0,Z0,X1,Z1,span,s=dict(hi=(-12288,-12288,12288,20480,2048,2.),core=(-24576,-24576,32768,32768,4096,4.))[kind]; L=[]
    for z in range(Z0,Z1,span):
        for x in range(X0,X1,span):
            a=int((x+24576)/4); b=int((z+24576)/4); q=mask[max(b,0):b+span//4:4,max(a,0):a+span//4:4]
            if q.size and (q==0).mean()>.002: L.append((x,z))
    if k==0: print(kind,len(L),'tiles',flush=True)
    for x,z in L[k::n]:
        fn=f'raw/rel/{kind}_{x}_{z}.npy'
        if os.path.exists(fn): continue
        t=time.time(); a=region(x-s*2,z-s*2,int(span/s)+4,int(span/s)+4,s); np.save(fn+'.tmp.npy',a); os.replace(fn+'.tmp.npy',fn); print(kind,x,z,'empty %.3f'%(a<-9000).mean(),round(time.time()-t,1),flush=True)
