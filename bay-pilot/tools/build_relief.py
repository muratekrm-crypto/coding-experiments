# fine relief on top of the 8 m / 16 m height grids: what the laser survey shows and the coarse grids miss.
# python build_relief.py prep | hi k n | core k n        -> out/rel/{2|4}_{x}_{z}.webp, 1024 px, grey 128 = nothing to add
import sys
from common import *
import numpy as np, cv2, duckdb, shapely
from shapely import wkb
RMAX=24.; hi=np.load('raw/final_hi.npy'); co=np.load('raw/final_core.npy'); HX,HZ,CX,CZ=-12288,-12288,-24576,-24576
def cr(t): return np.stack([-.5*t+t*t-.5*t**3,1-2.5*t*t+1.5*t**3,.5*t+2*t*t-1.5*t**3,-.5*t*t+.5*t**3],1)
def cub(g,x0,z0,s,xs,zs): # smooth surface through the coarse heights: its slopes are the ones the game shades with
    def side(v,n): f=np.clip(v/s,0,n-1.001); i=f.astype(int); return np.clip(i[:,None]+np.arange(-1,3),0,n-1),cr(f-i)
    ix,wx=side(xs-x0,g.shape[1]); iz,wz=side(zs-z0,g.shape[0]); x1,z1=ix.min(),iz.min(); q=g[z1:iz.max()+1,x1:ix.max()+1].astype(np.float64)
    h=np.einsum('ajk,jk->aj',q[:,ix-x1],wx); return np.einsum('jkb,jk->jb',h[iz-z1],wz)
def ins(g,x0,z0,s,x,z,m):
    ax=x-x0; az=z-z0; bx=(g.shape[1]-1)*s-ax; bz=(g.shape[0]-1)*s-az; return np.clip(np.minimum(np.minimum(ax,az),np.minimum(bx,bz))/m,0,1)
def base(xs,zs):
    c=cub(co,CX,CZ,16,xs,zs); k=ins(hi,HX,HZ,8,xs[None],zs[:,None],160.)
    if (k>0).any(): c=c+(cub(hi,HX,HZ,8,xs,zs)-c)*k
    return c
def to_xz(g): return shapely.transform(g,lambda a: np.stack([(a[:,0]-LON0)*MLON,-(a[:,1]-LAT0)*MLAT],1))
def prep():  # where the ground must stay as the coarse grid has it: towns (houses stand on it), airfields, water.  8 m cells over the core square
    n=7168; q=np.zeros((n,n),np.uint8); c=duckdb.connect(); P=lambda a: np.round((np.asarray(a)-[CX,CZ])/8*16).astype(np.int32)
    r=c.execute("select wkb from 'raw/ov_building.parquet'").fetchnumpy()['wkb']; g=to_xz(shapely.from_wkb(np.array([bytes(b) for b in r],object))); b=shapely.bounds(g); a=shapely.area(g); ok=(b[:,0]>CX)&(b[:,2]<CX+57344)&(b[:,1]>CZ)&(b[:,3]<CZ+57344)
    d=np.zeros((n,n),np.float32); ix=((b[ok,0]+b[ok,2])/2-CX)/8; iz=((b[ok,1]+b[ok,3])/2-CZ)/8; np.add.at(d,(iz.astype(int),ix.astype(int)),np.minimum(a[ok],900)); d=cv2.GaussianBlur(d,(0,0),4.5)/64 # share of the ground that is roof, over some 40 m
    w=1-np.clip((d-.012)/.05,0,1)
    for wd,b in c.execute("select source_tags['width'],wkb from 'raw/ov_infrastructure.parquet' where class in('runway','taxiway','taxilane','apron','helipad')").fetchall():
        s=to_xz(wkb.loads(bytes(b)))
        if s.geom_type=='LineString': cv2.polylines(q,[P(s.coords)],False,1,max(1,int(float(wd or 25)/8)),shift=4)
        elif s.geom_type=='Polygon': cv2.fillPoly(q,[P(s.exterior.coords)],1,shift=4)
    D=cv2.distanceTransform(1-q,cv2.DIST_L2,5)*8; w*=np.clip((D-90)/130,0,1)
    m=np.load('raw/mask_ocean.npy',mmap_mode='r')[::2,::2][:n,:n]; D=cv2.distanceTransform((m==0).astype(np.uint8),cv2.DIST_L2,5)*8; w*=np.clip((D-2)/16,0,1)
    lw=cv2.resize(np.load('raw/final_core_w.npy'),None,fx=2,fy=2,interpolation=cv2.INTER_NEAREST)[:n,:n]; w*=1-cv2.dilate(lw,np.ones((3,3),np.uint8))
    w=cv2.GaussianBlur(w.astype(np.float32),(0,0),1.2); np.save('raw/relief_mask.npy',w.astype(np.float32)); print('mask',w.mean())
def tile(kind,x0,z0,W):
    s,span=(2.,2048) if kind=='hi' else (4.,4096); fn=f'raw/rel/{kind}_{x0}_{z0}.npy'
    if kind=='core' and not os.path.exists(fn): return None
    a=np.load(fn).astype(np.float64); n=1024; g=np.arange(-2,n+2)*s; B=base(x0+g,z0+g); d=np.where(a<-9000,0,a-B); d[np.abs(d)>60]=0
    k=np.array([-1,9,9,-1])/16; d=cv2.sepFilter2D(d,-1,k,k,anchor=(1,1),borderType=cv2.BORDER_REPLICATE)[2:n+2,2:n+2] # to the middle of the pixels
    c=np.arange(n)*s+s/2; wx=((x0+c-CX)/8-.5).astype(np.float32); wz=((z0+c-CZ)/8-.5).astype(np.float32); m=cv2.remap(W,*np.meshgrid(wx,wz),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); return d*m
enc=lambda d: np.clip(np.round(128+127*np.sign(d)*np.sqrt(np.minimum(np.abs(d)/RMAX,1))),1,255).astype(np.uint8)
dec=lambda q: np.sign(q-128.)*((q-128.)/127)**2*RMAX
if __name__=='__main__':
    if sys.argv[1]=='prep': prep(); sys.exit()
    kind,k,n=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]); W=np.load('raw/relief_mask.npy'); os.makedirs('out/rel',exist_ok=True); L=sorted(tuple(map(int,f[len(kind)+1:-4].split('_'))) for f in os.listdir('raw/rel') if f.startswith(kind+'_') and f.endswith('.npy') and 'tmp' not in f)
    for x,z in L[k::n]:
        d=tile(kind,x,z,W)
        if np.abs(d).max()<.25: continue
        cv2.imwrite(f"out/rel/{2 if kind=='hi' else 4}_{x}_{z}.webp",enc(d),[cv2.IMWRITE_WEBP_QUALITY,int(sys.argv[4]) if len(sys.argv)>4 else 92])
