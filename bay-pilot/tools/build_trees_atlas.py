# joins the baked pictures of the trees (bake/trees.py) into one atlas: 16 columns = 8 kinds x 2, 4 rows = seen from 5, 28, 52 and 80 degrees.
# python build_trees_atlas.py bake/tree[,dir2...] out_dir       later directories win. tree_c.webp colour, tree_g.webp four grey pictures side by side below each other: cover, normal x, normal y, light
import sys, os, numpy as np, cv2
D=sys.argv[1].split(','); OUT=sys.argv[2]; K=['broad','fir','cypress','euca','street','oak','palm','pine']; T=256
TINT=dict(pine=(.80,1.04,.82),oak=(.80,1.,.90),broad=(.83,1.,.92),cypress=(.86,1.,.90),euca=(1.02,1.,.98),palm=(1.02,.96,.95),street=(1.02,.98,1.))   # r g b
LUM=dict(broad=.090,fir=.064,cypress=.060,euca=.082,street=.100,oak=.070,palm=.095,pine=.066)
def rd(k,v,r,m):
    for d in D[::-1]:
        p=f'{d}/{k}_{v}_{r}_{m}.png'
        if os.path.exists(p): return cv2.imread(p,-1).astype(np.float32)/65535
    if os.environ.get('LAX') and v: return rd(k,0,r,m)
    raise SystemExit('missing '+p)
srgb=lambda c: np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055)
def fill(c,a):   # spread colours outwards under the cut-out edge
    P=[(c*a[...,None],a)]
    while P[-1][1].shape[0]>1: x,w=P[-1]; P.append((cv2.resize(x,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA).reshape(x.shape[0]//2,-1,x.shape[2]),cv2.resize(w,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)))
    x,w=P[-1]; f=x/np.maximum(w,1e-6)[...,None]
    for x,w in P[-2::-1]: f=cv2.resize(f,(x.shape[1],x.shape[0]),interpolation=cv2.INTER_LINEAR).reshape(x.shape); f=x+f*(1-w[...,None])
    return f
C=np.zeros((4*T,16*T,3),np.float32); G=np.zeros((4,4*T,16*T),np.float32); yy,xx=np.mgrid[0:T,0:T]
for i,k in enumerate(K):
    for v in (0,1):
        for r in range(4):
            a,n,o=rd(k,v,r,'albedo'),rd(k,v,r,'normal'),rd(k,v,r,'ao')[...,0]; al=np.clip(a[...,3]*1.15,0,1); c=a[...,:3]; m=al>.6; edge=np.minimum(np.minimum(xx,T-1-xx),np.minimum(yy,T-1-yy)); al=al*np.clip(edge/6-.15,0,1) if (al[:, [1,-2]]>.5).any() else al
            leaf=m&((c[...,1]>c[...,2]*1.02)); g=c[leaf]@np.array([.11,.59,.3]) if leaf.any() else np.array([.1]); c=c*np.clip(LUM[k]/max(g.mean(),1e-3),.5,2.2); c=np.where((c[...,1]>c[...,2]*.9)[...,None],c*np.array(TINT.get(k,(1,1,1))[::-1],np.float32),c)
            c=fill(c,al); q=fill(np.dstack([n[...,2],n[...,1],o]),al); nx,ny=q[...,0]*2-1,q[...,1]*2-1
            ys,xs=np.nonzero(leaf if leaf.sum()>200 else m); cx,cy=np.percentile(xs,[4,96]).mean(),np.percentile(ys,[4,96]).mean(); rx,ry=max(np.ptp(np.percentile(xs,[4,96]))/2,8)*1.15,max(np.ptp(np.percentile(ys,[4,96]))/2,8)*1.15
            sx,sy=np.clip((xx-cx)/rx,-1,1),np.clip((cy-yy)/ry,-1,1); l=np.maximum(1,np.hypot(sx,sy)); sx,sy=sx/l,sy/l; nx,ny=nx*.55+sx*.72,ny*.55+sy*.72; l=np.maximum(1,np.hypot(nx,ny)/.97); nx,ny=nx/l,ny/l
            w=(slice(r*T,r*T+T),slice((i*2+v)*T,(i*2+v)*T+T)); C[w]=c; G[0][w]=al; G[1][w]=nx*.5+.5; G[2][w]=ny*.5+.5; G[3][w]=np.clip(q[...,2],0,1)
u=lambda x: np.clip(np.round(x*255),0,255).astype(np.uint8); os.makedirs(OUT,exist_ok=True)
cv2.imwrite(f'{OUT}/tree_c.webp',u(srgb(C)),[cv2.IMWRITE_WEBP_QUALITY,93]); cv2.imwrite(f'{OUT}/tree_g.webp',u(np.vstack(list(G))),[cv2.IMWRITE_WEBP_QUALITY,82]); print([os.path.getsize(f'{OUT}/tree_{k}.webp')//1024 for k in 'cg'],'KB')
b=np.full(C.shape,.35,np.float32); L=np.array([.45,.6,.66]); nz=np.sqrt(np.clip(1-(G[1]*2-1)**2-(G[2]*2-1)**2,.04,1)); lit=np.clip((G[1]*2-1)*L[0]+(G[2]*2-1)*L[1]+nz*L[2],0,1)*(.45+.55*G[3])*3.2+G[3]*.9; pic=C*lit[...,None]; m=(G[0]>.45)[...,None]; cv2.imwrite(f'{OUT}/tree_view.jpg',cv2.resize(u(srgb(np.where(m,pic,b))),None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
