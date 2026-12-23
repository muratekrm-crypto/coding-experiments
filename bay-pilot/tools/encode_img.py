# raw RGBN tile -> WebP with the land mask in alpha
import sys
from common import *
import numpy as np, cv2, duckdb, shapely, pickle, glob, io
from shapely import wkb, STRtree
import shapely.ops, struct, webp
def to_xz(g): return shapely.transform(g,lambda a: np.stack([(a[:,0]-LON0)*MLON,-(a[:,1]-LAT0)*MLAT],1))
LK=('lake','reservoir','water','river','canal')
def geoms(far):
    fn=f'raw/wgeom_{int(far)}.pkl'
    if os.path.exists(fn): return pickle.load(open(fn,'rb'))
    c=duckdb.connect(); sea=[];lake=[];pier=[]
    for st,cl,b in c.execute(f"select subtype,class,wkb from 'raw/ov_water{'_far' if far else ''}.parquet'").fetchall():
        g=to_xz(wkb.loads(bytes(b)))
        if g.geom_type not in('Polygon','MultiPolygon'): continue
        if st=='ocean': sea.append(g)
        elif (st in LK or cl in('pond','lagoon')) and cl not in('drain','ditch','wastewater','basin') and g.area>(1.5e5 if far else 2500): lake.append(g)
    if not far:
        for b, in c.execute("select wkb from 'raw/ov_infrastructure.parquet' where class in('pier','breakwater','groyne')").fetchall():
            g=to_xz(wkb.loads(bytes(b)))
            if g.geom_type in('Polygon','MultiPolygon'): pier.append(g)
    r=(sea,lake,pier); pickle.dump(r,open(fn,'wb')); return r
def fill(img,g,v,x0,z0,s):
    for p in ([g] if g.geom_type=='Polygon' else [q for q in getattr(g,'geoms',[]) if q.geom_type=='Polygon']):
        cv2.fillPoly(img,[np.round(((np.asarray(r.coords)-[x0,z0])/s-.5)*16).clip(-2**27,2**27).astype(np.int32) for r in [p.exterior,*p.interiors]],v,shift=4)
def water(x0,z0,res,n=2048,m=64):
    sea,lake,pier=geoms(res>=16); N=n+2*m; X=x0-m*res; Z=z0-m*res; bx=shapely.box(X,Z,X+N*res,Z+N*res); w=np.zeros((N,N),np.uint8)
    for L,v in((sea,1),(lake,1),(pier,0)):
        for g in L:
            if g.intersects(bx): fill(w,shapely.clip_by_rect(g,X-9*res,Z-9*res,X+(N+9)*res,Z+(N+9)*res) if v else g,v,X,Z,res)
    return w,m
def alpha(x0,z0,res):
    w,m=water(x0,z0,res)
    if not w.any(): return None,w[m:-m,m:-m]
    d=cv2.distanceTransform(w,cv2.DIST_L2,5)*res            # metres to land, inside water
    a=np.where(w>0,np.clip(1-d/60,0,1)*160,255); a=np.where(w>0,np.round(a/10)*10,255).astype(np.uint8)
    return a[m:-m,m:-m],w[m:-m,m:-m]
def grade(a,w,res):
    """soften baked-in shadows, small colour trim"""
    f=a[:3].transpose(1,2,0).astype(np.float32)/255; lin=f**2.2; L=lin@np.array([.3,.59,.11],np.float32)+1e-4
    if res<=4:
        valid=(w==0).astype(np.float32); s=26/res; num=cv2.GaussianBlur(L*valid,(0,0),s); den=cv2.GaussianBlur(valid,(0,0),s)+1e-3; B=num/den
        r=L/np.maximum(B,.02); k=.62; g=np.where(r<k,k*np.power(np.maximum(r,.02)/k,.68),r); g=np.where(g>2.2,2.2+(g-2.2)*.5,g); lift=g/np.maximum(r,.02)
        # shadows are lit by blue sky: warm them as they are lifted
        t=np.clip(lift-1,0,1.5)[...,None]; lin=lin*lift[...,None]*(1+t*np.array([.07,.01,-.10],np.float32))
    return (np.clip(lin,0,1)**(1/2.2)*255+.5).astype(np.uint8)
def webp_bytes(im,q):
    """WebP without its smoothing filter: at these sizes that filter melts grass, scrub and roofs into a blur"""
    p=webp.WebPPicture.from_numpy(np.ascontiguousarray(im)); c=webp.WebPConfig.new(quality=q); k=c.ptr; k.method=6; k.filter_strength=0; k.sns_strength=50; k.alpha_quality=100
    return bytes(p.encode(c).buffer())
def encode(fn,q=None):
    res,x,z=(float(v) for v in os.path.basename(fn)[:-4].split('_')); x,z=int(x),int(z); res=int(res) if res>=1 else res; out=f'out/img/{res}_{x}_{z}.webp'
    a=np.load(fn); al,w=alpha(x,z,res); rgb=grade(a,w,res); hole=(a[:3].max(0)==0)
    if al is None: al=np.full(w.shape,255,np.uint8)
    deep=(al==0); rgb[deep|(hole&(w>0))]=(38,62,66); rgb[hole&(w==0)]=(92,96,80)
    b=webp_bytes(np.dstack([rgb,al]) if (al<255).any() else rgb,q or {.5:42,1:45,2:45,4:42,16:55,64:55}[res]); open(out+'.tmp','wb').write(b); os.replace(out+'.tmp',out)
    return res,x,z,len(b),float((al==255).mean()),float(hole.mean())
if __name__=='__main__':
    k,n=int(sys.argv[1]),int(sys.argv[2]); L=sorted(f for f in glob.glob('raw/img/*_*_*.npy') if 'tmp' not in f)
    for f in L[k::n]:
        if os.path.exists(f'out/img/{os.path.basename(f)[:-4]}.webp'): continue
        print(*encode(f),flush=True)
