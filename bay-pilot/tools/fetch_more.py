# the hills of Marin and the East Bay at 1 m, the south of the city at 0.5 m.  python fetch_more.py k n
import sys
from mosaic import *
mask=np.load('raw/mask_ocean.npy',mmap_mode='r')   # 4 m, origin -24576, 1 = water
Z1=[(-16384,-18432,-4096,-4096),(6144,-14336,16384,10240)]; ZH=[(-8192,4096,3072,9216)]
def land(x0,z0,s,m=40):
    a=int(max(0,(x0-m+24576)/4)); b=int((x0+s+m+24576)/4); c=int(max(0,(z0-m+24576)/4)); d=int((z0+s+m+24576)/4); return float((mask[c:d:2,a:b:2]==0).mean())
def tiles():
    T=set()
    for R,res in ((Z1,1),(ZH,.5)):
        s=int(2048*res)
        for x0,z0,x1,z1 in R:
            for z in range(z0,z1,s):
                for x in range(x0,x1,s):
                    if land(x,z,s)>.012: T.add((res,x,z))
    return sorted(T)
if __name__=='__main__':
    k,n=int(sys.argv[1]),int(sys.argv[2]); L=[t for t in tiles() if not os.path.exists(f'raw/img/{t[0]}_{t[1]}_{t[2]}.npy')]
    if k==0: print('tiles',{r:sum(1 for t in L if t[0]==r) for r in (1,.5)},flush=True)
    for i,(res,x,z) in enumerate(L[k::n]):
        fn=f'raw/img/{res}_{x}_{z}.npy'; t=time.time()
        try: a=region(x,z,2048,2048,float(res),(2024,2022,2020),threads=4,rs=Resampling.cubic)
        except Exception as e: print('Error',res,x,z,e,flush=True); continue
        np.save(fn+'.tmp.npy',a); os.replace(fn+'.tmp.npy',fn); print(i,res,x,z,round(time.time()-t,1),flush=True)
