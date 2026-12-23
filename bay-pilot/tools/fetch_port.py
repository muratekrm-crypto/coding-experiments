# half-metre photos of the port of Oakland, to find the containers in
import sys; sys.path.insert(0,'tools')
from mosaic import *
from rasterio.enums import Resampling
T=[(x,z) for z in range(-5120,-1024,1024) for x in range(6144,12288,1024)]
k,n=int(sys.argv[1]),int(sys.argv[2])
for x,z in T[k::n]:
    fn=f'raw/img/0.5_{x}_{z}.npy'
    if os.path.exists(fn): continue
    t=time.time(); a=region(x,z,2048,2048,.5,(2024,2022,2020),threads=4,rs=Resampling.cubic); np.save(fn+'.tmp.npy',a); os.replace(fn+'.tmp.npy',fn); print(x,z,round(time.time()-t,1),float((a[:3].max(0)>0).mean()),flush=True)
