# raw half-metre RGBN tiles (2048x2048 px, 1024 m) for the places people fly low over.  tile key: 0.5_x0_z0
import sys
from mosaic import *
mask=np.load('raw/mask_ocean.npy',mmap_mode='r')   # 4 m, origin -24576, 1 = water
# the photos have 0.6 m pixels, so finer than this there is nothing more to see
ZONES=[(-9216,-7168,-3072,-3072),(-8192,-3072,4096,4096),(-4096,-5120,3072,-3072),(0,14336,6144,19456),(-6144,-8192,-3072,-4096),
       (3072,-6144,5120,-2048),(-2048,-10240,1024,-8192),(-1024,-6144,0,-5120),(0,4096,4096,6144)] # bridge, city, bay front, SFO, Marin, Treasure Island, Angel Island, Alcatraz, south-east
def land(x0,z0,s=1024,m=40):
    a=int((x0-m+24576)/4); b=int((x0+s+m+24576)/4); c=int((z0-m+24576)/4); d=int((z0+s+m+24576)/4); return float((mask[c:d:2,a:b:2]==0).mean())
def tiles():
    T={(x,z) for x0,z0,x1,z1 in ZONES for z in range(z0,z1,1024) for x in range(x0,x1,1024)}
    return sorted(t for t in T if land(*t)>.012)
if __name__=='__main__':
    k,n=int(sys.argv[1]),int(sys.argv[2]); L=tiles()
    if k==0: print('tiles',len(L),flush=True)
    for i,(x,z) in enumerate(L[k::n]):
        fn=f'raw/img/0.5_{x}_{z}.npy'
        if os.path.exists(fn): continue
        t=time.time(); a=region(x,z,2048,2048,.5,(2024,2022,2020),threads=4,rs=Resampling.cubic); np.save(fn+'.tmp.npy',a); os.replace(fn+'.tmp.npy',fn); print(i,x,z,round(time.time()-t,1),flush=True)
