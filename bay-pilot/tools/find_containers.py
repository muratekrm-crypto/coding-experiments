# python find_containers.py find k n (n runs side by side) | python find_containers.py stack
# finds the containers of the port of Oakland in the half-metre photo: place, direction, colour and how high the stack is (from its shadow)
import sys; sys.path.insert(0,'tools')
from common import *
import duckdb, shapely, numpy as np, cv2, json
from shapely import wkb
P=np.load('raw/port.npy',mmap_mode='r'); X0,Z0=6144,-5120; c=duckdb.connect()
def to_xz(g): return shapely.transform(g,lambda a: np.stack([(a[:,0]-LON0)*MLON,-(a[:,1]-LAT0)*MLAT],1))
Y=[(n,to_xz(wkb.loads(bytes(w)))) for n,w in c.execute("select name,wkb from 'raw/ov_land_use.parquet' where name ilike 'Port of Oakland%' or name ilike '%Intermodal%'").fetchall()]
box=shapely.box(X0,Z0,X0+6144,Z0+4096); B=[g for (w,) in c.execute("select wkb from 'raw/ov_building.parquet'").fetchall() for g in [to_xz(wkb.loads(bytes(w)))] if g.intersects(box)]
bm=np.zeros(P.shape[:2],np.uint8)
def fill(m,g,v=255):
    for p in (g.geoms if hasattr(g,'geoms') else [g]):
        if p.geom_type=='Polygon': cv2.fillPoly(m,[np.round((np.asarray(r.coords)-[X0,Z0])*2*16).astype(np.int32) for r in [p.exterior,*p.interiors]],v,shift=4)
for g in B: fill(bm,g.buffer(1))
out=[]; used=np.zeros(P.shape[:2],bool)
if sys.argv[1]=='stack':
    Y=[]; import glob; al=[o for f in sorted(glob.glob('raw/containers_a*.json')) for o in json.load(open(f))]; seen=np.zeros(P.shape[:2],np.uint8)
    for o in al:   # terminals overlap: keep the first container of a place
        i,j=int((o[0]-X0)*2),int((o[1]-Z0)*2)
        if not (0<=j<seen.shape[0] and 0<=i<seen.shape[1]) or seen[j,i]: continue
        u=np.array([np.cos(o[2]),np.sin(o[2])]); v=np.array([-u[1],u[0]]); q=np.array([o[0]-X0,o[1]-Z0]); cv2.fillPoly(seen,[np.round(np.array([(q+u*(o[3]/2-.5)*a+v*.9*b)*2 for a,b in((-1,-1),(1,-1),(1,1),(-1,1))])*16).astype(np.int32)],1,shift=4); out.append(o)
    print(len(al),'->',len(out))
if sys.argv[1]=='find': Y=sorted(Y,key=lambda t:-t[1].area)[int(sys.argv[2])::int(sys.argv[3])]
for name,g in Y:
    a=np.array(g.bounds); i0,j0=np.maximum(((a[:2]-[X0,Z0])*2).astype(int)-8,0); i1,j1=np.minimum(((a[2:]-[X0,Z0])*2).astype(int)+8,[P.shape[1],P.shape[0]])
    if i1-i0<40 or j1-j0<40: continue
    I=np.asarray(P[j0:j1,i0:i1,:3]); m=np.zeros(P.shape[:2],np.uint8); fill(m,g); m=(m[j0:j1,i0:i1]>0)&(bm[j0:j1,i0:i1]==0)&~used[j0:j1,i0:i1]
    gy=cv2.cvtColor(I,cv2.COLOR_RGB2GRAY).astype(np.float32); hsv=cv2.cvtColor(I,cv2.COLOR_RGB2HSV); S,V=hsv[...,1]/255.,hsv[...,2]/255.
    ex=((S>.30)&(V>.22))|((V>.90)&(S<.14)); ex&=m
    # main direction of the rows
    gx,gz=cv2.Sobel(gy,cv2.CV_32F,1,0),cv2.Sobel(gy,cv2.CV_32F,0,1); w=np.hypot(gx,gz)*cv2.dilate(ex.astype(np.uint8),np.ones((5,5)))*m; w[w<60]=0; an=np.mod(np.arctan2(gz,gx),np.pi/2); h=np.histogram(an,180,(0,np.pi/2),weights=w)[0]; h=np.convolve(np.r_[h[-3:],h,h[:3]],np.ones(5),'valid')[1:181]; th=(h.argmax()+.5)*np.pi/360
    # the photo turned so that rows run along x, four pixels a metre
    H,Wd=I.shape[:2]; k=2.; ct,st=np.cos(th),np.sin(th); cor=np.array([[0,0],[Wd,0],[Wd,H],[0,H]],float); r=np.stack([cor[:,0]*ct+cor[:,1]*st,-cor[:,0]*st+cor[:,1]*ct],1)*k; o=r.min(0); sz=np.ceil(r.max(0)-o).astype(int)
    M=np.array([[ct*k,st*k,-o[0]],[-st*k,ct*k,-o[1]]]); R=cv2.warpAffine(I,M,tuple(int(v) for v in sz),flags=cv2.INTER_CUBIC); E=cv2.warpAffine(ex.astype(np.float32),M,tuple(int(v) for v in sz)); Q=cv2.warpAffine(m.astype(np.uint8),M,tuple(int(v) for v in sz),flags=cv2.INTER_NEAREST)>0
    lab=cv2.cvtColor(R,cv2.COLOR_RGB2LAB).astype(np.float32); free=np.ones(E.shape,np.uint8); n0=len(out)
    for L in (12.2,6.1):
        cand=[]
        for d in (0,1):
            a,b=int(L*4),10; ks=(a,b) if d==0 else (b,a); cov=cv2.blur(E,ks); mu=[cv2.blur(lab[...,q],ks) for q in range(3)]; sd=np.sqrt(sum(np.maximum(cv2.blur(lab[...,q]**2,ks)-mu[q]**2,0) for q in range(3))); sc=cov-sd/60.
            loc=(sc>=cv2.dilate(sc,np.ones((5,5)))-1e-6)&(cov>.80)&(sd<26)&Q; ys,xs=np.nonzero(loc); cand+=[(sc[y,x],x,y,d,tuple(int(v) for v in np.round([mu[0][y,x],mu[1][y,x],mu[2][y,x]]))) for y,x in zip(ys,xs)]
        cand.sort(key=lambda t:-t[0])
        for s,x,y,d,col in cand:
            a,b=int(L*4),10; w2,h2=(a,b) if d==0 else (b,a); x0,y0=x-w2//2,y-h2//2
            if x0<0 or y0<0 or x0+w2>free.shape[1] or y0+h2>free.shape[0]: continue
            f=free[y0:y0+h2,x0:x0+w2]
            if f.mean()<.88: continue
            f[:]=0; p=np.linalg.solve(M[:,:2],np.array([x,y],float)-M[:,2]); wx,wz=X0+(i0+p[0])/2,Z0+(j0+p[1])/2; out.append([float(wx),float(wz),float(th+(np.pi/2 if d else 0)),L,col,name])
    used[j0:j1,i0:i1]|=m; print(name,'angle',round(np.degrees(th),1),'found',len(out)-n0,flush=True)
print(len(out))
if sys.argv[1]=='find': json.dump(out,open(f'raw/containers_a{sys.argv[2]}.json','w')); sys.exit()
# height of the stacks from the shadow west of the block
sh=(np.asarray(P[...,:3]).max(-1)<92)&(bm==0); occ=np.zeros(P.shape[:2],np.uint8)
def quad(o,e=0): x,z,t,L=o[:4]; u=np.array([np.cos(t),np.sin(t)]); v=np.array([-u[1],u[0]]); p=np.array([x-X0,z-Z0]); return np.array([(p+u*(L/2+e)*i+v*(1.22+e)*j)*2 for i,j in((-1,-1),(1,-1),(1,1),(-1,1))])
for o in out: cv2.fillPoly(occ,[np.round(quad(o,.6)*16).astype(np.int32)],255,shift=4)
# walking east along each row: how long was the shadow just before the block of containers began
occ=cv2.morphologyEx(occ,cv2.MORPH_CLOSE,np.ones((3,3)))>0; S8=np.zeros(occ.shape,np.uint8); H_=occ.shape[0]; r=np.zeros(H_,np.int32); last=r.copy(); lit=np.full(H_,99); gap=np.full(H_,99)
for x in range(occ.shape[1]):
    o_=occ[:,x]; d=sh[:,x]&~o_; new=o_&(gap>3); last=np.where(new,np.where(lit<=11,r+2*(r>3),0),last); S8[:,x]=np.minimum(np.where(o_,last,0),60)
    r=np.where(d,np.where(lit<=2,r+1,1),r); lit=np.where(d,0,lit+1); gap=np.where(o_,0,gap+1)
for o in out:
    q=quad(o); x0,z0=np.maximum(np.floor(q.min(0)).astype(int),0); x1,z1=np.ceil(q.max(0)).astype(int)+1; v=S8[z0:z1,x0:x1]; m_=occ[z0:z1,x0:x1]; ls=np.percentile(v[m_],65)*.5 if m_.any() else 0; o.append(int(np.clip(round(ls*1.45/2.6),1,6)))
print('levels',np.bincount([o[6] for o in out]).tolist()); json.dump(out,open('raw/containers.json','w'))
im=np.array(P[...,2::-1]); 
for o in out: cv2.polylines(im,[np.round(quad(o)*16).astype(np.int32)],True,(0,255,255) if o[6]<3 else (255,0,255),1,cv2.LINE_AA,shift=4)
def crop(x,z,s,f): i,j=int((x-X0)*2),int((z-Z0)*2); cv2.imwrite(f,cv2.resize(im[j:j+s,i:i+s],(1200,1200),interpolation=cv2.INTER_LINEAR))
crop(9300,-2350,1000,'out/cont1.jpg'); crop(8700,-3600,1000,'out/cont2.jpg')
