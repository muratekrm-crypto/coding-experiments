# close-up texture of the ground: one 512 px square per kind, four numbers per pixel (light and dark, height, tilt x, tilt z).
# Photographs are CC0 from Poly Haven / ambientCG, the scrub is rendered from CC0 plant models (bake/scrub.py).
# python build_ground.py assets_dir scrub_dir out.webp      -> grey planes, 4 per kind (one per number), two kinds per row
import sys, glob, os, numpy as np, cv2
A,SC,OUT=sys.argv[1:4]; N=512
def rd(p,flag=cv2.IMREAD_UNCHANGED): a=cv2.imread(p,flag); assert a is not None,p; return square(a.astype(np.float32)/(65535 if a.dtype==np.uint16 else 255))
def find(d,*k):
    for q in k:
        f=sorted(glob.glob(f'{d}/*{q}*'))
        if f: return f[0]
lin=lambda c: np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
lum=lambda a: a[...,2]*.3+a[...,1]*.59+a[...,0]*.11
def blur(a,s): # with the edges joined
    n=a.shape[0]; p=min(n,int(s*3)+2); b=np.pad(a,p,mode='wrap'); return cv2.GaussianBlur(b,(0,0),s)[p:p+n,p:p+n]
def small(a): return cv2.resize(a,(N,N),interpolation=cv2.INTER_AREA)
def norm01(h,lo=2,hi=98): a,b=np.percentile(h,[lo,hi]); return np.clip((h-a)/(b-a+1e-9),0,1)
def square(a): h,w=a.shape[:2]; return np.concatenate([a]*(w//h),0) if w>h else np.concatenate([a]*(h//w),1) if h>w else a
def layer(d,flat=.75,sig=.16,ns=1.,rot=0,ao=1.,con=1.):
    c=lum(lin(rd(find(d,'Diffuse','_Color')))); f=find(d,'Displacement'); h=rd(f); h=h if h.ndim==2 else h[...,0]; n=rd(find(d,'nor_gl','NormalGL')); f=find(d,'/AO','AmbientOcclusion'); o=rd(f) if f else np.ones_like(c); o=o if o.ndim==2 else o[...,0]
    nx,ny=n[...,2]*2-1,n[...,1]*2-1; m=max(q.shape[0] for q in (c,h,nx,o)); c,h,nx,ny,o=(cv2.resize(q,(m,m)) if q.shape[0]!=m else q for q in (c,h,nx,ny,o)); c=c*(1-ao+ao*o); c=c/(blur(c,c.shape[0]*sig)*flat+c.mean()*(1-flat)); h=h-blur(h,h.shape[0]*sig)*flat; c,h,nx,ny=map(small,(c,h,nx,ny)); c=c/c.mean(); c=c**con; c/=c.mean()
    return c,norm01(h),nx*ns,-ny*ns # up on the picture is north, that is -z
def scrub():
    a,o,z=(rd(f'{SC}/scrub_{m}.png') for m in ('albedo','ao','z')); al=a[...,3]; n=al.shape[0]
    # leaves are too fine for the ground to show one by one: light them by the shape of the bush
    col=lum(a)/np.maximum(al,1e-3); occ=lum(o)/np.maximum(al,1e-3); hz=lum(z); hz=np.where(al>.05,hz,0); hs=blur(hz,1.5)
    c=al*(col/np.average(col,weights=al))**.45*(.30+1.25*occ)+(1-al)*1.35; hb=blur(hz,3.5)*3.; g=n/14.; dx=(np.roll(hb,-1,1)-np.roll(hb,1,1))*g/2; dz=(np.roll(hb,-1,0)-np.roll(hb,1,0))*g/2; k=1/np.sqrt(1+dx*dx+dz*dz)
    c,h,nx,nz=map(small,(c,np.clip(hs/ np.percentile(hs,99.5),0,1),-dx*k,-dz*k)); return c/c.mean(),h,nx,nz
P=f'{A}/ph/'; Q=f'{A}/acg/'
L=[('scrub',scrub()),('grass',layer(Q+'Ground037',flat=.9,ns=1.,con=1.15)),('soil',layer(P+'coast_sand_01',flat=.9)),('rocky',layer(P+'aerial_rocks_04',flat=.8,con=1.)),('cliff',layer(P+'marble_cliff_06',flat=.7,con=.9)),
   ('sand',layer(P+'aerial_beach_01',flat=1.,con=1.6)),('asphalt',layer(P+'asphalt_04',flat=.9)),('concrete',layer(Q+'Concrete034',flat=.6)),('litter',layer(P+'forrest_ground_01',flat=.9))]
enc=lambda v: np.clip(np.round(v*255),0,255).astype(np.uint8)
rows=[np.hstack([enc(np.sqrt(np.clip(c,0,4))/2),enc(h),enc(nx*.5+.5),enc(nz*.5+.5)]) for _,(c,h,nx,nz) in L]
if len(rows)%2: rows.append(np.full_like(rows[0],128))
im=np.vstack([np.hstack(rows[i:i+2]) for i in range(0,len(rows),2)]); cv2.imwrite(OUT,im,[cv2.IMWRITE_WEBP_QUALITY,80]); print([k for k,_ in L],im.shape,os.path.getsize(OUT)//1024,'KB'); cv2.imwrite(OUT.replace('.webp','_view.jpg'),cv2.resize(im,None,fx=.42,fy=.42,interpolation=cv2.INTER_AREA))
