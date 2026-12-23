# finer photos of the airfields people start from or land on: half a metre on the field itself, one metre around it
# python fetch_fields.py k n   (part k of n)
import sys; sys.path.insert(0,'tools')
from mosaic import *
from rasterio.enums import Resampling
T=[(.5,x,z) for x in (-8192,-7168) for z in (28672,29696)]+[(.5,14336,z) for z in (28672,29696)]                       # Half Moon Bay, San Carlos
T+=[(.5,x,z) for x in (15360,16384,17408,18432) for z in (4096,5120,6144,7168,8192)]                                    # Oakland
T+=[(1,x,z) for x in (-8192,-6144) for z in (26624,28672,30720)]+[(1,x,z) for x in (12288,14336,16384) for z in (28672,30720)]+[(1,x,z) for x in (16384,18432) for z in (4096,6144,8192)]+[(1,x,12288) for x in (24576,26624)]
k,n=int(sys.argv[1]),int(sys.argv[2])
for r,x,z in T[k::n]:
    fn=f'raw/img/{r:g}_{x}_{z}.npy'
    if os.path.exists(fn) or os.path.exists(f'out/img/{r:g}_{x}_{z}.webp'): continue
    t=time.time(); a=region(x,z,2048,2048,r,(2024,2022,2020),threads=4,rs=Resampling.cubic if r<1 else Resampling.average); np.save(fn+'.tmp.npy',a); os.replace(fn+'.tmp.npy',fn); print(r,x,z,round(time.time()-t,1),float((a[:3].max(0)>0).mean()),flush=True)
