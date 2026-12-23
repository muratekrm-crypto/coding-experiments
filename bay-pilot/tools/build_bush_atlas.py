# joins the pictures of bushes and rocks (bake/bush.py) into one atlas: 8 columns (0-3 bushes, 4-5 rocks, 6-7 low clumps) x 4 rows = seen from 5, 28, 52 and 80 degrees.
# The colours are made neutral, half grey on average: in the game every bush takes the colour of the photo at its place.
# python build_bush_atlas.py bake/bush256 out_dir      bush_c.webp colour, bush_g.webp four grey pictures below each other: cover, normal x, normal y, light
import sys, os, numpy as np, cv2
D,OUT=sys.argv[1],sys.argv[2]; T=256; KEEP=[.40,.40,.40,.40,.55,.55,.40,.40]
srgb=lambda c: np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055)
def fill(c,a):
    P=[(c*a[...,None],a)]
    while P[-1][1].shape[0]>1: x,w=P[-1]; P.append((cv2.resize(x,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA).reshape(x.shape[0]//2,-1,x.shape[2]),cv2.resize(w,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA)))
    x,w=P[-1]; f=x/np.maximum(w,1e-6)[...,None]
    for x,w in P[-2::-1]: f=cv2.resize(f,(x.shape[1],x.shape[0]),interpolation=cv2.INTER_LINEAR).reshape(x.shape); f=x+f*(1-w[...,None])
    return f
C=np.zeros((4*T,8*T,3),np.float32); G=np.zeros((4,4*T,8*T),np.float32); yy,xx=np.mgrid[0:T,0:T]; W=np.array([.11,.59,.3],np.float32)
for i in range(8):
    for r in range(4):
        a,n,o=[cv2.imread(f'{D}/bush_{i}_{r}_{m}.png',-1).astype(np.float32)/65535 for m in ('albedo','normal','ao')]; al=np.clip(a[...,3]*1.25,0,1); edge=np.minimum(np.minimum(xx,T-1-xx),np.minimum(yy,T-1-yy)); al*=np.clip(edge/5-.1,0,1); c=a[...,:3]; m=al>.6
        if i not in (4,5):   # a ragged foot instead of a straight cut where the bush meets the ground
            yb=np.percentile(np.nonzero(m)[0],99.5); yt=np.percentile(np.nonzero(m)[0],1); rs=np.random.default_rng(i*9+r); nz=sum(cv2.resize(rs.random((n,n)).astype(np.float32),(T,T),interpolation=cv2.INTER_CUBIC)*k for n,k in((12,.4),(28,.35),(60,.25))); f=(yb-yy)/(yb-yt)/(.34 if r<2 else .16); al*=np.clip((f-(nz-.15)*.95)*5+.5,0,1); m=al>.6
        l=c@W; mean=c[m].mean(0); c=np.clip(c/mean*.46,0,1); g=(c@W)[...,None]; c=np.clip(g+(c-g)*KEEP[i],0,1); c=np.clip(.46+(c-.46)*.85,0,1)
        c=fill(c,al); q=fill(np.dstack([n[...,2],n[...,1],cv2.GaussianBlur(o[...,0],(0,0),.7)]),al); nx,ny=q[...,0]*2-1,q[...,1]*2-1
        ys,xs=np.nonzero(m); cx,cy=np.percentile(xs,[4,96]).mean(),np.percentile(ys,[4,96]).mean(); rx,ry=max(np.ptp(np.percentile(xs,[4,96]))/2,8)*1.15,max(np.ptp(np.percentile(ys,[4,96]))/2,8)*1.15; sx,sy=np.clip((xx-cx)/rx,-1,1),np.clip((cy-yy)/ry,-1,1); l=np.maximum(1,np.hypot(sx,sy)); sx,sy=sx/l,sy/l
        k=(.95,.10) if i in (4,5) else (.55,.72); nx,ny=nx*k[0]+sx*k[1],ny*k[0]+sy*k[1]; l=np.maximum(1,np.hypot(nx,ny)/.97); nx,ny=nx/l,ny/l; sk=np.clip(q[...,2],0,1); sk=np.clip(sk/max(np.percentile(sk[m],92),.3),0,1)
        w=(slice(r*T,r*T+T),slice(i*T,i*T+T)); C[w]=c; G[0][w]=al; G[1][w]=nx*.5+.5; G[2][w]=ny*.5+.5; G[3][w]=sk
u=lambda x: np.clip(np.round(x*255),0,255).astype(np.uint8); os.makedirs(OUT,exist_ok=True)
cv2.imwrite(f'{OUT}/bush_c.webp',u(srgb(C)),[cv2.IMWRITE_WEBP_QUALITY,90]); cv2.imwrite(f'{OUT}/bush_g.webp',u(np.vstack(list(G))),[cv2.IMWRITE_WEBP_QUALITY,82]); print([os.path.getsize(f'{OUT}/bush_{k}.webp')//1024 for k in 'cg'],'KB')
b=np.full(C.shape,.35,np.float32); L=np.array([.45,.6,.66]); nz=np.sqrt(np.clip(1-(G[1]*2-1)**2-(G[2]*2-1)**2,.04,1)); lit=np.clip((G[1]*2-1)*L[0]+(G[2]*2-1)*L[1]+nz*L[2],0,1)*(.45+.55*G[3])*3.2+G[3]*.9; pic=C*np.array([.05,.09,.07])*2*lit[...,None]; m=(G[0]>.45)[...,None]; cv2.imwrite(f'{OUT}/bush_view.jpg',cv2.resize(u(srgb(np.where(m,pic,b))),None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA))
