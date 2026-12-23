# every street, alley, park path and railway of the Bay, with widths fitted between the houses.
# python pack_streets.py gap k n   : distance from each street to the houses beside it
# python pack_streets.py pack      : out/road/{fx}_{fz}.png, one file per 8192 m square
import sys, glob, struct
from common import *; from pack import png_bytes
import numpy as np, duckdb, shapely, cv2, pickle
from shapely import wkb
X0=Z0=-24576; SPAN=57344
def to_xz(g): return shapely.transform(g,lambda a: np.stack([(a[:,0]-LON0)*MLON,-(a[:,1]-LAT0)*MLAT],1))
MAJ={'motorway':0,'trunk':1,'primary':2,'secondary':3,'tertiary':4,'residential':5,'unclassified':5,'living_street':5,'service':6,'pedestrian':7,'footway':7,'cycleway':7,'path':8,'track':8,'bridleway':8,'standard_gauge':9}
def roads():
    fn='raw/streets.pkl'
    if os.path.exists(fn): return pickle.load(open(fn,'rb'))
    c=duckdb.connect(); info={}
    for i,fl,lv,ar in c.execute("select id,road_flags,level_rules,access_restrictions from 'raw/ov_roads.parquet'").fetchall():
        info[i]=(sorted((tuple(f['between'] or (0,1)),'t' if 'is_tunnel' in f['values'] or 'is_covered' in f['values'] else 'b') for f in (fl or []) if {'is_bridge','is_tunnel','is_covered'}&set(f['values'])),max([r['value'] for r in (lv or [])],default=0),any((r.get('access_type')=='denied' and (r.get('when') or {}).get('heading')=='backward') for r in (ar or [])))
    out=[]
    for i,cl,sb,nm,b in c.execute("select id,class,subclass,name,wkb from 'raw/ov_segment.parquet'").fetchall():
        k=MAJ.get(cl)
        if k is None or sb in('sidewalk','crosswalk'): continue
        g=to_xz(wkb.loads(bytes(b)))
        if g.geom_type!='LineString' or g.length<(3 if k<6 else 8): continue
        a=np.asarray(g.coords)
        if a[:,0].max()<X0 or a[:,0].min()>X0+SPAN or a[:,1].max()<Z0 or a[:,1].min()>Z0+SPAN: continue
        fl,lv,one=info.get(i,([],0,False)); parts=[]; pos=0.
        for (s,e),t in fl:
            if s>pos+1e-6: parts.append((pos,s,''))
            if t!='t': parts.append((max(s,pos),e,'b'))
            pos=max(pos,e)
        if pos<1-1e-6: parts.append((pos,1.,''))
        for s,e,t in parts:
            q=g if (s,e)==(0.,1.) else shapely.ops.substring(g,s,e,normalized=True)
            if q.geom_type=='LineString' and q.length>2: out.append((k,sb or '',one,t=='b',lv,np.asarray(q.coords)))
    pickle.dump(out,open(fn,'wb')); return out
def pts(a,st=6.,skip=11.):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(a,axis=0).T))]; L=d[-1]; s=np.arange(skip,L-skip+.01,st) if L>2*skip+st else np.array([L/2]); return np.stack([np.interp(s,d,a[:,0]),np.interp(s,d,a[:,1])],1)
def gap(k,n):
    R=roads(); T=4096; P=[];I=[]
    for i,r in enumerate(R):
        if r[0]<=6: q=pts(r[5]); P.append(q); I.append(np.full(len(q),i))
    P=np.concatenate(P); I=np.concatenate(I); tx=((P[:,0]-X0)//T).astype(int); tz=((P[:,1]-Z0)//T).astype(int); c=duckdb.connect(); b=c.execute("select wkb from 'raw/ov_building.parquet'").fetchnumpy()['wkb']; g=to_xz(shapely.from_wkb(np.array([bytes(q) for q in b],object))); g=g[shapely.get_type_id(g)==3]; tree=shapely.STRtree(g); D=np.full(len(P),60.,np.float32)
    keys=sorted({(a,b) for a,b in zip(tx.tolist(),tz.tolist()) if 0<=a<14 and 0<=b<14})[k::n]
    for a,b in keys:
        m=48; x0=X0+a*T-m; z0=Z0+b*T-m; N=T+2*m; im=np.ones((N,N),np.uint8); J=tree.query(shapely.box(x0,z0,x0+N,z0+N)); co,ix=shapely.get_coordinates(shapely.get_exterior_ring(g[J]),return_index=True)
        if len(J): sp=np.split(np.round((co-[x0,z0]-.5)*8).astype(np.int32),np.flatnonzero(np.diff(ix))+1); [cv2.fillPoly(im,[q],0,shift=3) for q in sp]
        d=cv2.distanceTransform(im,cv2.DIST_L2,5); w=(tx==a)&(tz==b); u=((P[w]-[x0,z0]).astype(int)).clip(0,N-1); D[w]=d[u[:,1],u[:,0]]
    np.save(f'raw/gap_{k}.npy',np.where(np.isin(tx*100+tz,[a*100+b for a,b in keys]),D,-1)); np.save('raw/gap_i.npy',I); print('gap',k,len(keys),flush=True)
def insf(x,z): return z<7900+0*x and -9300<x<5200 and z>-3400 and not (x>1500 and z>7300)
HW={0:9.6,1:8.6,2:8.4,3:7.4,4:6.2,5:5.2}; SW={0:0,1:0,2:2.6,3:2.4,4:2.0,5:1.6}
def pack():
    R=roads(); D=np.max([np.load(f) for f in sorted(glob.glob('raw/gap_[0-9].npy'))],0); I=np.load('raw/gap_i.npy'); o=np.argsort(I,kind='stable'); st=np.searchsorted(I[o],np.arange(len(R)+1)); D=D[o]; W=[]
    for i,(k,sb,one,br,lv,a) in enumerate(R):
        link=sb=='link'; d=D[st[i]:st[i+1]]; g=float(np.percentile(d,30)) if len(d) else 60.; m=a[len(a)//2]; sf=insf(m[0],m[1])
        if k<=5:
            h,s=HW[k],SW[k]
            if sf and k>=1: h={1:8.8,2:8.6,3:7.4,4:6.2,5:5.7}[k]; s={1:3.,2:3.6,3:3.6,4:3.6,5:3.6}[k]
            if one and k in(1,2,3): h*=.82
            if link: h=3.9 if one or k==0 else 5.; s=0
            if k>=1 and not link:
                if g<h+s+.2: h=max(2.3,min(h,g-(1.4 if k==5 and g<7 else 2.6))); s=max(.6,g-h)
                elif sf and g<h+8 and k==5: s=min(4.7,g-h)
                elif sf and g<h+9: h=min(h+2.,max(h,g-4.2)); s=min(5.,g-h)
        elif k==6: h={'driveway':1.7,'parking_aisle':3.1,'alley':2.4}.get(sb,2.7); s=0; h=min(h,max(1.2,g-.3))
        elif k==7: h=1.35; s=0
        elif k==8: h=1.15; s=0
        else: h=1.9; s=0
        W.append((h,s))
    # junctions: the same point used by several streets
    from collections import defaultdict
    N=defaultdict(list); key=lambda p: (round(p[0]*4),round(p[1]*4))
    for i,r in enumerate(R):
        if r[0]<=5 and not r[3]:
            n=len(r[5])
            for j,p in enumerate(r[5]): N[key(p)].append((i,1 if j in(0,n-1) else 2))
    J={p:L for p,L in N.items() if sum(d for _,d in L)>=3 and len({i for i,_ in L})>=2}
    files=defaultdict(list); nj=0
    for i,(k,sb,one,br,lv,a) in enumerate(R):
        h,s=W[i]; q=[tuple(p) for p in a]; jw=[0]*len(q)
        if k<=5 and not br:
            for j,p in enumerate(q):
                L=J.get(key(p))
                if L:
                    o=[W[t][0] for t,_ in L if t!=i]
                    if o: jw[j]=max(o); nj+=1
        # thin out between junctions, then cut into pieces of 400 m at most
        keep=[0]; b=0
        for j in range(1,len(q)):
            if jw[j] or j==len(q)-1:
                if j-b>1:
                    t=np.asarray(shapely.simplify(shapely.LineString(q[b:j+1]),.3 if k<6 else .5).coords); S={tuple(v):None for v in t}; keep+= [x for x in range(b+1,j) if q[x] in S]
                keep.append(j); b=j
        q=[q[j] for j in keep]; jw=[jw[j] for j in keep]; pc=[[q[0]],[jw[0]]]; L=0; out=[]
        for j in range(1,len(q)):
            p0=np.array(pc[0][-1]); p1=np.array(q[j]); l=float(np.hypot(*(p1-p0))); m=int(l//400)
            for t in range(1,m+1): v=tuple(p0+(p1-p0)*t/(m+1)); pc[0].append(v); pc[1].append(0); out.append(pc); pc=[[v],[0]]; L=0
            pc[0].append(q[j]); pc[1].append(jw[j]); L+=l/(m+1)
            if L>400 and j<len(q)-1: out.append(pc); pc=[[q[j]],[jw[j]]]; L=0
        out.append(pc)
        for Q,JW in out:
            c=np.asarray(Q); mx,mz=(c.min(0)+c.max(0))/2; fx,fz=int(mx//8192),int(mz//8192)
            if -3<=fx<4 and -3<=fz<4: files[fx,fz].append((k|(16 if one else 0)|(32 if sb=='link' else 0)|(64 if br else 0),h,s,min(3,max(0,int(lv))),c,JW))
    os.makedirs('out/road',exist_ok=True); tot=0
    for (fx,fz),L in sorted(files.items()):
        L.sort(key=lambda r:((r[4][0][1]//256),(r[4][0][0]//256),r[0])); b=bytearray(struct.pack('<I',len(L))); px,pz=fx*65536,fz*65536
        def vi(v):
            while v>127: b.append(v&127|128); v>>=7
            b.append(v)
        zz=lambda v: 2*v if v>=0 else -2*v-1
        for f,h,s,lv,c,jw in L:
            q=np.round(c*8).astype(int).tolist(); b+=bytes((f,round(h*8),round(s*8)|(lv<<6))); vi(len(q))
            for j,(x,z) in enumerate(q):
                vi(zz(x-px)*2+(1 if jw[j] else 0)); vi(zz(z-pz)); px,pz=x,z
                if jw[j]: b.append(round(jw[j]*8))
        tot+=png_bytes(f'out/road/{fx}_{fz}.png',bytes(b),2048)
    k=np.array([r[0] for r in R]); print('streets',len(R),'junctions',nj,'files',len(files),'KB',tot//1024,{c:(int((k==c).sum()),round(float(np.median([W[i][0] for i in np.flatnonzero(k==c)[:20000]])),1),round(float(np.median([W[i][1] for i in np.flatnonzero(k==c)[:20000]])),1)) for c in range(10)})
if __name__=='__main__':
    import shapely.ops
    if sys.argv[1]=='roads': print(len(roads()))
    elif sys.argv[1]=='gap': gap(int(sys.argv[2]),int(sys.argv[3]))
    else: pack()
