# crop(x0,z0,w,h) -> BGR photo at 0.5 m from the raw tiles (1 m ones where there is nothing finer)
import numpy as np, os, cv2, glob
def tile(x,z,r):
    f=f'raw/img/{r}_{x}_{z}.npy'
    if not os.path.exists(f): return None
    a=np.load(f,mmap_mode='r'); return a
def crop(x0,z0,w,h):
    W,H=int(w*2),int(h*2); out=np.zeros((H,W,3),np.uint8); have=np.zeros((H,W),bool)
    for r,span in (('1',2048),('0.5',1024)):
        for tz in range(int(np.floor(z0/span))*span,int(z0+h),span):
            for tx in range(int(np.floor(x0/span))*span,int(x0+w),span):
                a=tile(tx,tz,r)
                if a is None: continue
                a=np.moveaxis(np.asarray(a[:3] if a.shape[0]<8 else a[...,:3]),0,-1) if a.shape[0]<8 else np.asarray(a[...,:3])
                s=2 if r=='1' else 1
                if s==2: a=np.repeat(np.repeat(a,2,0),2,1)
                n=a.shape[0]; ox,oz=int((tx-x0)*2),int((tz-z0)*2); i0,j0=max(0,ox),max(0,oz); i1,j1=min(W,ox+n),min(H,oz+n)
                if i1<=i0 or j1<=j0: continue
                q=a[j0-oz:j1-oz,i0-ox:i1-ox]; ok=q.max(-1)>0; out[j0:j1,i0:i1][ok]=q[ok]; have[j0:j1,i0:i1]|=ok
    return out[...,::-1].copy(),have
