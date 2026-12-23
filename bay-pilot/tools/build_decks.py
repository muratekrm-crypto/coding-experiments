# raised roads: every viaduct, overpass and ramp of the street map gets a height, a deck and columns.
# python build_decks.py bay-pilot out.png   (needs raw/seg.f32 from dump_seg.mjs, and node for heights.mjs)
import sys, struct, subprocess, os; from common import *; from pack import png_bytes
import numpy as np, shapely, scipy.sparse as sp; from scipy.sparse.linalg import spsolve; from scipy.sparse.csgraph import dijkstra; from shapely import STRtree; from scipy.spatial import cKDTree
REPO,OUT=sys.argv[1:3]; HERE=os.path.dirname(os.path.abspath(__file__))
def heights(p):
    np.asarray(p,np.float32).tofile('raw/hq.f32'); subprocess.run(['node',HERE+'/heights.mjs',REPO,'raw/hq.f32','raw/ho.f32'],check=True,stdout=subprocess.DEVNULL); return np.fromfile('raw/ho.f32',np.float32).reshape(-1,2).astype(float)
S=np.fromfile('raw/seg.f32',np.float32).reshape(-1,10).astype(float); F=S[:,7].astype(int); K=F&15; BR=(F>>6&1)==1; LV=F>>7&3
up=np.flatnonzero(BR&(K<=6)); flat=np.flatnonzero(~BR&(K<=6)); rail=np.flatnonzero(~BR&(K==9))
line=lambda a: shapely.linestrings(np.stack([a[:,0:2],a[:,2:4]],1))
# pieces, cut where another raised piece ends on them
U=S[up]; UL=line(U); E=np.unique(np.round(U[:,:4].reshape(-1,2)*8),axis=0)/8; T=STRtree(UL); q,h=T.query(shapely.points(E),predicate='dwithin',distance=.4); cuts={}
for a,b in zip(q,h):
    p=E[a]; r=U[b]; 
    if min(np.hypot(*(p-r[:2])),np.hypot(*(p-r[2:4])))>.4: cuts.setdefault(b,[]).append(p)
P=[]   # ax az bx bz s hw sw f A B
for i,r in enumerate(U):
    d=np.hypot(r[2]-r[0],r[3]-r[1]); L=[(0,r[:2])]+sorted([(float(np.hypot(*(p-r[:2]))),p) for p in cuts.get(i,[])],key=lambda t:t[0])+[(d,r[2:4])]
    for (t0,a),(t1,b) in zip(L,L[1:]): P.append([*a,*b,r[4]+t0,r[5],r[6],r[7],min(900,r[8]+t0),min(900,r[9]+d-t1)])
P=np.array(P); print('raised pieces',len(U),'after cuts',len(P),round(np.hypot(P[:,2]-P[:,0],P[:,3]-P[:,1]).sum()/1e3),'km')
# samples every 12 m; nodes are shared where pieces meet
key=lambda p: (int(round(p[0]*8)),int(round(p[1]*8))); ID={}; XY=[]; EA=[];EB=[];EL=[];EP=[]; ch=[]
def node(p,own):
    if own:
        k=key(p)
        if k in ID: return ID[k]
        ID[k]=len(XY)
    XY.append((float(p[0]),float(p[1]))); return len(XY)-1
for i,r in enumerate(P):
    d=np.hypot(r[2]-r[0],r[3]-r[1]); n=max(1,int(np.ceil(d/12))); ids=[node(r[:2],1)]+[node(r[:2]+(r[2:4]-r[:2])*t/n,0) for t in range(1,n)]+[node(r[2:4],1)]; ch.append(ids)
    for a,b in zip(ids,ids[1:]): EA.append(a);EB.append(b);EL.append(max(d/n,.2));EP.append(i)
XY=np.array(XY); EA,EB,EL,EP=map(np.array,(EA,EB,EL,EP)); N=len(XY); PF=P[:,7].astype(int); pk=PF&15; plv=np.maximum(1,PF>>7&3); link=(PF>>5&1)==1; hw=P[:,5]; H=heights(XY); G=np.maximum(H[:,0],0); D=H[:,1]
lev=np.zeros(N); np.maximum.at(lev,EA,plv[EP]); np.maximum.at(lev,EB,plv[EP]); nh=np.zeros(N); np.maximum.at(nh,EA,hw[EP]); np.maximum.at(nh,EB,hw[EP])
# ends on the ground: where a road goes on without a bridge. The height is looked up some metres on, past the edge of the bank
FL=S[flat]; fe=np.concatenate([FL[:,:2],FL[:,2:4]]); fo=np.concatenate([FL[:,2:4],FL[:,:2]]); kt=cKDTree(fe); bnd=np.full(N,np.nan); go={}; own=np.array(sorted(ID.values()))
for i in own:
    J=kt.query_ball_point(XY[i],.35); J=[j for j in J if FL[j%len(FL),7]%16<=6]
    if J: d=[(fo[j]-fe[j])/max(np.hypot(*(fo[j]-fe[j])),.1) for j in J]; go[i]=d
deg=np.bincount(np.concatenate([EA,EB]),minlength=N); tip=[i for i in own if deg[i]==1 and i not in go and np.isnan(D[i])]
qx=[]; own2=list(go); 
for i in own2: qx+= [XY[i]+u*t for u in go[i][:4] for t in (6,12)]+[XY[i]]*(8-2*min(4,len(go[i])))
Q=np.maximum(heights(np.array(qx))[:,0],0).reshape(-1,8)
for i,q in zip(own2,Q): bnd[i]=max(G[i],min(q.max(),G[i]+3.5))
for i in tip: bnd[i]=G[i]
fix=np.where(np.isnan(D),bnd,D); isf=~np.isnan(fix); print('samples',N,'on the ground at',len(go),'loose ends',len(tip),'on big bridges',int((~np.isnan(D)).sum()))
# how high can and must it be with sane slopes
gr=np.where(pk<=1,.05,.075); gr=np.where(link,.07,gr)[EP]; hb=fix[isf]; ib=np.flatnonzero(isf); hi=hb.max()+1
def reach(w0,g=None): g=gr if g is None else g; W=sp.coo_matrix((np.r_[g*EL,w0+1e-3],(np.r_[EA,np.full(len(ib),N)],np.r_[EB,ib])),shape=(N+1,N+1)); return dijkstra(W.tocsr(),directed=False,indices=N)[:N]
C=reach(hb); L=hi-reach(hi-hb); C=np.where(np.isfinite(C),C,1e3); L=np.where(np.isfinite(L),L,-1e3); up_=np.array([0,6.9,12.8,18.8])[lev.astype(int)]
C2=reach(hb,np.maximum(gr*1.25,.085)); C2=np.where(np.isfinite(C2),C2,1e3)   # what a hump may reach at most
T0=np.clip(G+up_,np.minimum(L,C),np.maximum(L,C)); T0=np.where(isf,fix,T0)
# neighbours along the road, nearly straight on, share their slope; roads side by side share their height
adj=[[] for _ in range(N)]
for a,b,l,p in zip(EA,EB,EL,EP): adj[a].append((b,l,p)); adj[b].append((a,l,p))
R=[];Cc=[];V=[];Y=[]; m=0
def row(c,v,y):
    global m
    R.extend([m]*len(c)); Cc.extend(c); V.extend(v); Y.append(y); m+=1
for i in range(N):
    A=adj[i]
    for x in range(len(A)):
        for y in range(x+1,len(A)):
            a,la,_=A[x]; b,lb,_=A[y]; ua=(XY[a]-XY[i])/la; ub=(XY[b]-XY[i])/lb
            if ua@ub<-.8: w=70.; row([a,i,b],[w/la,-w/la-w/lb,w/lb],0.)
    w=60. if isf[i] else .05*np.sqrt(max(sum(q[1] for q in A)/2,1)/12)*(3. if False else 1.); row([i],[w],w*T0[i])
mid=(XY[EA]+XY[EB])/2; ux=(XY[EB]-XY[EA])/EL[:,None]; el=plv[EP]; SL=shapely.linestrings(np.stack([XY[EA],XY[EB]],1)); ST=STRtree(SL)
def cover(pts,own):   # raised pieces whose surface holds a point: point number, piece edge
    a,b=ST.query(shapely.points(pts),predicate='dwithin',distance=14.); d=shapely.distance(shapely.points(pts[a]),SL[b]); k=(d<hw[EP[b]]+.3)&(EP[b]!=own[a]); return a[k],b[k],d[k]
nd=np.arange(N); np1=np.zeros(N,int); np1[EA]=EP; np1[EB]=EP; dirn=np.zeros((N,2)); dirn[EA]=ux; dirn[EB]=ux
a,b=ST.query(shapely.points(XY),predicate='dwithin',distance=20.); d=shapely.distance(shapely.points(XY[a]),SL[b]); k=(EP[b]!=np1[a])&(d<nh[a]+hw[EP[b]]+.4)&(el[b]==lev[a])&(np.abs((dirn[a]*ux[b]).sum(1))>.88); a,b,d=a[k],b[k],d[k]; t=np.clip(((XY[a]-XY[EA[b]])*ux[b]).sum(1)/EL[b],0,1); nl=0
for i,e,tt,dd in zip(a,b,t,d):
    if i in(EA[e],EB[e]): continue
    w=3.*min(1,(nh[i]+hw[EP[e]]+.4-dd)/1.5); row([i,EA[e],EB[e]],[w,-w*(1-tt),-w*tt],0.); nl+=1
print('side by side',nl)
# what passes over what
AL=np.concatenate([flat,rail]); a,b=STRtree(line(S[AL])).query(SL,predicate='intersects'); X=[]   # flat road under a raised piece
pa=S[AL[b]]; c=shapely.get_coordinates(shapely.centroid(shapely.intersection(SL[a],line(pa)))); near=np.minimum(np.hypot(*(c-XY[EA[a]]).T),np.hypot(*(c-XY[EB[a]]).T)); k=(near>.6)|(~isf[EA[a]]&~isf[EB[a]]); X_f=(a[k],c[k],np.where(K[AL[b]]==9,7.4,6.4)[k])
a,b=ST.query(SL,predicate='crosses'); k=(el[a]>el[b]); X_u=(a[k],b[k],shapely.get_coordinates(shapely.centroid(shapely.intersection(SL[a[k]],SL[b[k]])))); gx=np.maximum(heights(X_f[1])[:,0],0); print('crossings over ground roads',len(X_f[0]),'over raised ones',len(X_u[0]))
base=(list(R),list(Cc),list(V),list(Y),m); hold={}
for it in range(5):
    A=sp.csr_matrix((V,(R,Cc)),shape=(m,N)); h=spsolve((A.T@A+sp.eye(N)*1e-9).tocsc(),A.T@np.array(Y)); bad=0
    tt=lambda e,p: np.clip(((p-XY[EA[e]])*ux[e]).sum(1)/EL[e],0,1); at=lambda e,p: h[EA[e]]*(1-tt(e,p))+h[EB[e]]*tt(e,p)
    f1=X_f[2]-(at(X_f[0],X_f[1])-gx); f2=6.6-(at(X_u[0],X_u[2])-at(X_u[1],X_u[2])); print('pass',it,'too low over ground',int((f1>.6).sum()),'over raised',int((f2>.6).sum()),'worst',round(f1.max(),1),round(f2.max(),1))
    for j in np.flatnonzero(f1>.3): hold[0,j]=hold.get((0,j),1.5)*1.6
    for j in np.flatnonzero(f2>.3): hold[1,j]=hold.get((1,j),1.5)*1.6
    R,Cc,V,Y,m=list(base[0]),list(base[1]),list(base[2]),list(base[3]),base[4]
    for (q,j),w in hold.items():
        w=min(w,8.)
        if q==0: e=X_f[0][j]; u=tt(np.array([e]),X_f[1][j:j+1])[0]; row([EA[e],EB[e]],[w*(1-u),w*u],w*min(gx[j]+X_f[2][j],C2[EA[e]]*(1-u)+C2[EB[e]]*u))
        else: e,g=X_u[0][j],X_u[1][j]; p=X_u[2][j:j+1]; u=tt(np.array([e]),p)[0]; v=tt(np.array([g]),p)[0]; row([EA[e],EB[e],EA[g],EB[g]],[w*(1-u),w*u,-w*(1-v),-w*v],w*6.6)
h=np.maximum(h,G+.2); h=np.where(isf&np.isnan(D),fix+.12,h); print('height over ground',np.percentile(h-G,[5,25,50,75,95,99.5]).round(1),'steepest',np.percentile(np.abs(h[EB]-h[EA])/EL,[50,90,99,99.9]).round(3))
np.savez('raw/decks.npz',XY=XY,h=h,G=G,EA=EA,EB=EB,EL=EL,EP=EP,P=P,D=D,isf=isf,chl=np.array([len(c) for c in ch]),chi=np.concatenate(ch),gi=np.array(own2),gd=np.array([go[i][0] for i in own2]),X=X_f[1],Xe=X_f[0],Xd=f1)
# ---- what is drawn: ribbons with parapets, columns under them
W=hw+np.where(P[:,6]>.3,P[:,6],.55); prio=np.where(link,0,30)-pk*2+hw+np.arange(len(P))*1e-5; HD=h.copy()
runs=[]; i=0
while i<len(P):
    j=i; ids=list(ch[i])
    while j+1<len(P) and ch[j+1][0]==ids[-1] and (P[j+1,5:8]==P[i,5:8]).all() and len(ids)<60: j+=1; ids+=ch[j][1:]
    runs.append((i,j,ids)); i=j+1
FT=STRtree(line(S[flat])); fh=S[flat,5]
def inside(pts,hh,own,dh,pr=None):   # is a point on another deck of nearly the same height (and of higher rank)?
    o=np.zeros(len(pts),bool); a,b,d=cover(pts,np.full(len(pts),own)); t=np.clip(((pts[a]-XY[EA[b]])*ux[b]).sum(1)/EL[b],0,1); hb=h[EA[b]]*(1-t)+h[EB[b]]*t; k=(np.abs(hb-hh[a])<dh)&(d<hw[EP[b]]-.35)
    if pr is not None: k&=prio[EP[b]]>pr
    o[a[k]]=True; return o
def free(p,y):   # may a column stand here?
    a=FT.query(shapely.Point(p),predicate='dwithin',distance=14.); 
    if len(a) and (shapely.distance(shapely.Point(p),FT.geometries[a])<fh[a]+1.3).any(): return False
    a=RT.query(shapely.Point(p),predicate='dwithin',distance=3.2)
    if len(a): return False
    a,b,d=cover(np.array([p]),np.array([-1])); 
    if not len(b): return True
    t=np.clip(((p-XY[EA[b]])*ux[b]).sum(1)/EL[b],0,1); hb=h[EA[b]]*(1-t)+h[EB[b]]*t; return not ((hb<y-2.2)&(d<hw[EP[b]]+1)).any()
RT=STRtree(line(S[rail])); buf=bytearray(); cols=[]; npt=0; nr=0; px=pz=ph=0; lastu={}
def vu(v):
    v=int(v)
    while v>127: buf.append(v&127|128); v>>=7
    buf.append(v)
zz=lambda v: 2*v if v>=0 else -2*v-1
extq=[]; ext={}
for i in own2: extq.append(XY[i]+go[i][0]*9.)
eh=np.maximum(heights(np.array(extq))[:,0],0); ext={i:(extq[n],eh[n],go[i][0]) for n,i in enumerate(own2)}
for a,b,ids in runs:
    ids=np.array(ids); big=~np.isnan(D[ids])
    if big[:-1].all() and big[1:].all(): continue
    # cut away what the big bridges draw themselves, keep one sample of overlap
    keep=np.flatnonzero(~(big&np.r_[big[1:],True]&np.r_[True,big[:-1]])); lo,hi_=keep[0],keep[-1]; L0=np.r_[0,np.cumsum(np.hypot(*np.diff(XY[ids],axis=0).T))]; q=XY[ids[lo:hi_+1]]; hh=h[ids[lo:hi_+1]].copy(); L=L0[lo:hi_+1]; nid=ids[lo:hi_+1]
    if len(q)<2: continue
    s0=P[a,4]+L[0]; A0=min(900,P[a,8]+L[0]); B1=min(900,P[b,9]+L0[-1]-L[-1]); w=W[a]; tg=np.gradient(q,axis=0); tg/=np.maximum(np.hypot(*tg.T),1e-6)[:,None]; tan=[None,None]
    for e,(n0,n1) in enumerate(((nid[0],nid[1]),(nid[-1],nid[-2]))):   # joints: the direction halfway to the next stretch
        u=(XY[n1]-XY[n0]); u/=np.hypot(*u); best=None
        for (m1,l,p) in adj[n0]:
            v=(XY[m1]-XY[n0])/l
            if m1!=n1 and v@u<-.8 and abs(hw[p]-hw[a])<4 and (best is None or v@u<best@u): best=v
        t=u if best is None else (u-best)/np.hypot(*(u-best)); tan[e]=t if e==0 else -t
    tg[0],tg[-1]=tan; side=np.stack([-tg[:,1],tg[:,0]],1); bits=np.zeros(len(q),int)
    for sd,bt in ((-1,1),(1,2)):
        e=q+side*sd*(w+.1); bits|=np.where(inside(e,hh,a,1.7),0,bt)
        gd=[len(FT.query(shapely.Point(p),predicate='dwithin',distance=.2))>0 or any(shapely.distance(shapely.Point(p),FT.geometries[j])<fh[j]-.3 for j in FT.query(shapely.Point(p),predicate='dwithin',distance=11.)) if y<1.6 else False for p,y in zip(e,hh-G[nid])]; bits&=np.where(gd,3-bt,3)
    low=inside(q,hh,a,1.3,prio[a])|inside(q+side*(hw[a]-.3),hh,a,1.3,prio[a])|inside(q-side*(hw[a]-.3),hh,a,1.3,prio[a]); hh-=low*.08
    # columns
    y0=hh-G[nid]; T_=L[-1]-L[0]; st=31. if pk[a]<=1 else 23.; st=T_/max(1,round(T_/st)); s=st*.5 if T_>9 else 1e9
    while s<T_-2 and y0.max()>3:
        for o in (0,4,-4,8,-8):
            v=s+o
            if v<3 or v>T_-3: continue
            c=np.array([np.interp(v,L-L[0],q[:,0]),np.interp(v,L-L[0],q[:,1])]); y=float(np.interp(v,L-L[0],hh)); g=float(np.interp(v,L-L[0],G[nid])); j=min(len(tg)-1,int(np.searchsorted(L-L[0],v))); n=side[j]
            if y-g<3: break
            if inside(c[None],np.array([y]),a,1.5,prio[a])[0]: break
            wide=hw[a]>=7.4; r=.5*hw[a]; ty=None
            if wide and free(c+n*r,y) and free(c-n*r,y): ty=1
            elif free(c,y): ty=0
            elif o in(8,-8,4,-4) and y-g>4.5 and free(c+n*(w+1.3),y) and free(c-n*(w+1.3),y): ty=2
            if ty is not None: cols.append((c[0],c[1],np.arctan2(tg[j,0],tg[j,1]),y,ty,hw[a])); break
        s+=st
    # an apron onto the ground where the bridge ends
    for e in (0,-1):
        i=nid[e]
        if i in ext and np.isnan(D[i]):
            p,g,u=ext[i]; t=tg[e]*(1 if e else -1)
            if u@t>.75:
                if e==0: q=np.concatenate([[p],q]); hh=np.r_[g+.03,hh]; bits=np.r_[0,bits]; L=np.r_[L[0]-9,L]; tg=np.concatenate([[-u],tg]); s0=max(0,s0-9); A0=max(-8,A0-9)
                else: q=np.concatenate([q,[p]]); hh=np.r_[hh,g+.03]; bits=np.r_[bits,0]; L=np.r_[L,L[-1]+9]; tg=np.concatenate([tg,[u]]); B1=max(-8,B1-9)
    # thin out where it runs straight and even
    kp=[0]; j=0
    while j<len(q)-1:
        n=j+1
        while n+1<len(q) and L[n+1]-L[j]<=50 and (bits[j:n+2]==bits[j]).all():
            t=(L[j+1:n+1]-L[j])/(L[n+1]-L[j]); 
            if np.abs(q[j+1:n+1]-(q[j]+(q[n+1]-q[j])*t[:,None])).max()>.05 or np.abs(hh[j+1:n+1]-(hh[j]+(hh[n+1]-hh[j])*t)).max()>.05: break
            n+=1
        kp.append(n); j=n
    q,hh,bits=q[kp],hh[kp],bits[kp]; buf+=bytes((int(PF[a])&63,round(hw[a]*8),round(P[a,6]*8))); vu(len(q)); vu(s0*4); vu((A0+8)*4); vu((B1+8)*4)
    for t in (tg[0],tg[-1]): buf+=struct.pack('<H',int(round((np.arctan2(t[0],t[1])/(2*np.pi)%1)*65535)))
    for (x,z),y,bt in zip(q,hh,bits):
        X_,Z_,Y_=round(x*8),round(z*8),round(y*32); vu(zz(X_-px)); vu(zz(Z_-pz)); vu(zz(Y_-ph)); buf.append(int(bt)); px,pz,ph=X_,Z_,Y_; npt+=1
    nr+=1
cb=bytearray(); cols.sort(key=lambda c:(int(c[1]//1024),int(c[0]//1024)))
for x,z,d,y,ty,w in cols: cb+=struct.pack('<iiBhBB',round(x*8),round(z*8),int(round((d/np.pi%1)*255)),round(y*16),ty,round(w*8))
raw=struct.pack('<III',nr,len(cols),len(buf))+bytes(buf)+bytes(cb); print('ribbons',nr,'points',npt,'columns',len(cols),np.bincount([c[4] for c in cols]),'raw KB',len(raw)//1024,'file KB',png_bytes(OUT,raw)//1024)
