# fetch raw RGBN tiles for the game grid.  tile key: res_x0_z0 ; 2048x2048 px
import sys
from mosaic import *
mask=np.load('raw/mask_ocean.npy',mmap_mode='r')   # 4 m, origin -24576
def land_near(x0,z0,s,m=60):
    a=int(max(0,(x0-m+24576)/4)); b=int(min(14336,(x0+s+m+24576)/4)); c=int(max(0,(z0-m+24576)/4)); d=int(min(14336,(z0+s+m+24576)/4))
    if b<=a or d<=c: return 0
    return (mask[c:d:2,a:b:2]==0).mean()
R1=[(-10240,-4096,6144,10240),(-10240,-10240,-2048,-4096),(-2048,-6144,0,-4096),(2048,-6144,6144,-4096),(0,14336,8192,20480),(-2048,-10240,0,-8192)]
R2=[(-12288,-16384,4096,-4096),(-8192,8192,8192,28672),(8192,-20480,20480,-4096),(8192,-4096,24576,16384),(8192,20480,16384,28672)]
def tiles():
    T=set()
    for R,res in ((R1,1),(R2,2),([(-24576,-24576,32768,32768)],4)):
        s=2048*res
        for x0,z0,x1,z1 in R:
            for z in range((z0//s)*s,z1,s):
                for x in range((x0//s)*s,x1,s):
                    if land_near(x,z,s)>0.0005: T.add((res,x,z))
    return sorted(T)
if __name__=='__main__':
    k,n=int(sys.argv[1]),int(sys.argv[2]); L=tiles(); 
    if k==0: print('tiles',{r:sum(1 for t in L if t[0]==r) for r in (1,2,4)},flush=True)
    for i,(res,x,z) in enumerate(L):
        if i%n!=k: continue
        fn=f'raw/img/{res}_{x}_{z}.npy'
        if os.path.exists(fn): continue
        t=time.time(); a=region(x,z,2048,2048,float(res),(2024,2022,2020),threads=4); np.save(fn+'.tmp.npy',a); os.replace(fn+'.tmp.npy',fn)
        print(i,res,x,z,round(time.time()-t,1),flush=True)
