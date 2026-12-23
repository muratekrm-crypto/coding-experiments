# packs house fronts (bake/facade.py), tower fronts and roof coverings (CC0: ambientCG, Poly Haven) for the texture arrays of the city.
# python build_facades.py assets bake_dir out_dir      -> fac{512,256}_{c,ao,gl,pt,nx,ny}.webp, eight squares across
import sys, glob, os, numpy as np, cv2
A,B,OUT=sys.argv[1:4]
def rd(p): a=cv2.imread(p,cv2.IMREAD_UNCHANGED); assert a is not None,p; return a.astype(np.float32)/(65535 if a.dtype==np.uint16 else 255)
lin=lambda c: np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
srgb=lambda c: np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055)
lum=lambda a: a[...,2]*.3+a[...,1]*.59+a[...,0]*.11
g1=lambda a: a if a.ndim==2 else a[...,0]
def sq(a,n): return cv2.resize(a,(n,n),interpolation=cv2.INTER_AREA if a.shape[0]>=n and a.shape[1]>=n else cv2.INTER_CUBIC)
def baked(n):
    c,no,ao,m=(rd(f'{B}/{n}_{k}.png') for k in ('albedo','normal','ao','mask')); c=c[...,:3]; nx=no[...,2]*2-1; nz=no[...,0]*2-1 # blue green red = x y z, z is up
    glass=m[...,1]; paint=m[...,2]
    if n=='aptbrick': l=lum(c); k=(c[...,0]>c[...,2]*1.15)&(glass<.1); l=l/l[k].mean(); c=np.where(k[...,None],l[...,None]**.8*np.array([.085,.125,.29]),c)  # the photographed bricks are painted blue
    c=np.where(paint[...,None]>.5,c/.80,c) if n not in('metal',) else np.where(paint[...,None]>.5,c/.52,c); return c,g1(ao),glass,paint,nx,nz
def find(d,*k):
    for q in k:
        f=sorted(glob.glob(f'{d}/*{q}*'))
        if f: return f[0]
def tower(n,gain=1.):
    d=f'{A}/acg/{n}'; c=lin(rd(find(d,'_Color')))*gain; r=g1(rd(find(d,'Roughness'))); no=rd(find(d,'NormalGL')); f=find(d,'AmbientOcclusion'); ao=g1(rd(f)) if f else np.ones_like(r); glass=np.clip((.24-r)/.10,0,1); return c,ao,glass,np.zeros_like(r),no[...,2]*2-1,no[...,1]*2-1
def roof(p,flat=.7,con=1.,rot=0):
    d=f'{A}/{p}'; c=lum(lin(rd(find(d,'Diffuse','_Color')))); no=rd(find(d,'nor_gl','NormalGL')); f=find(d,'/AO','AmbientOcclusion'); ao=g1(rd(f)) if f else np.ones_like(c); nx,ny=no[...,2]*2-1,no[...,1]*2-1
    if rot: c,ao=np.rot90(c),np.rot90(ao); nx,ny=np.rot90(-ny),np.rot90(nx)
    n=c.shape[0]; p=n//2; b=cv2.GaussianBlur(np.pad(c,p,mode='wrap'),(0,0),n*.12)[p:-p,p:-p]; c=c/(b*flat+c.mean()*(1-flat)); c=(c/c.mean())**con; c=np.clip(c/c.mean()*.5,0,1); return np.repeat(c[...,None],3,2),ao,np.zeros_like(ao),np.ones_like(ao),nx,ny
H=['siding','stucco','shingle','boards','plaster','victorian','edwardian','marina','midcent','ground','aptbay','aptbrick','aptmodern','shops','office','school','metal','docks','windows','doors']
L=[(n,lambda n=n: baked(n)) for n in H]+[(n,lambda n=n,g=g: tower(n,g)) for n,g in (('Facade001',1.),('Facade005',1.),('Facade006',1.),('Facade018A',1.),('Facade019A',1.),('Facade020A',1.),('Facade021A',1.),('Facade022A',1.1),('Facade023A',1.3),('Facade024A',1.5),('Facade025A',1.4))]+[
  ('gravel',lambda: roof('ph/tarred_gravel',.9,.8)),('bitumen',lambda: roof('ph/bitumen',.8,.9)),('shingles',lambda: roof('ph/grey_roof_01',.8,.9)),('slates',lambda: roof('ph/roof_slates_02',.8,.8)),('clay',lambda: roof('ph/clay_roof_tiles_02',.8,.8)),('ribbed',lambda: roof('ph/box_profile_metal_sheet',.8,1.)),('pavers',lambda: roof('ph/concrete_pavement_02',.8,.9))]
os.makedirs(OUT,exist_ok=True); D=[(n,f()) for n,f in L]; u8=lambda a: np.clip(np.round(a*255),0,255).astype(np.uint8); X=8; R=-(-len(D)//X); print({n:i for i,(n,_) in enumerate(D)},'rows',R)
for N in (512,256):
    P={k:np.zeros((R*N,X*N)+((3,) if k=='c' else ()),np.uint8) for k in ('c','ao','gl','pt','nx','ny')}
    for i,(n,(c,ao,gl,pt,nx,ny)) in enumerate(D):
        c,ao,gl,pt,nx,ny=(sq(np.ascontiguousarray(q),N) for q in (c,ao,gl,pt,nx,ny)); y,x=i//X*N,i%X*N; w=(slice(y,y+N),slice(x,x+N)); P['c'][w]=u8(srgb(np.clip(c,0,1))) if i<len(H)+11 else u8(np.clip(c,0,1)); P['ao'][w]=u8(ao); P['gl'][w]=u8(gl); P['pt'][w]=u8(pt); P['nx'][w]=u8(nx*.5+.5); P['ny'][w]=u8(ny*.5+.5)
    t=0
    for k,a in P.items(): f=f'{OUT}/fac{N}_{k}.webp'; cv2.imwrite(f,a,[cv2.IMWRITE_WEBP_QUALITY,{'c':84,'ao':72,'gl':74,'pt':74,'nx':80,'ny':80}[k]]); t+=os.path.getsize(f); print(N,k,os.path.getsize(f)//1024,end=' KB | ')
    print('total',t//1024,'KB')
    if N==256: cv2.imwrite(f'{OUT}/view.jpg',cv2.resize(P['c'],None,fx=.8,fy=.8,interpolation=cv2.INTER_AREA))
