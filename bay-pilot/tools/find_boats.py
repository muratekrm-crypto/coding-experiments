# moored boats of the marinas, read off the half-metre photo: python find_boats.py k n -> raw/boats_k.json  [x, z, heading, length, width, r, g, b]
import sys; sys.path.insert(0,'tools')
from common import *; from crop import crop
import duckdb, shapely, numpy as np, cv2, json
from shapely import wkb
from shapely.strtree import STRtree
c=duckdb.connect(); O=-24576; SPAN=57344
to=lambda g: shapely.transform(g,lambda a: np.stack([(a[:,0]-LON0)*MLON,-(a[:,1]-LAT0)*MLAT],1))
P=[to(wkb.loads(bytes(w))) for w, in c.execute("select wkb from 'raw/ov_infrastructure.parquet' where class='pier'").fetchall()]
# docks in groups: whatever stands closer than 45 m to each other
S=[g.simplify(.3) for g in P if g.geom_type!='Point' and (g.geom_type=='LineString' and 4<g.length<400 or g.geom_type!='LineString' and 0<g.area<6000)]
G=shapely.union_all([s.buffer(22) for s in S]); G=[g for g in G.geoms if sum(1 for _ in range(1)) and g.area>4000]; T=STRtree(S); G=[g for g in G if len(T.query(g,predicate='intersects'))>7]
G=[g for g in G if abs(g.centroid.x-O-SPAN/2)<SPAN/2-300 and abs(g.centroid.y-O-SPAN/2)<SPAN/2-300]; G.sort(key=lambda g:-g.area)
W=[to(wkb.loads(bytes(w))) for w, in c.execute("select wkb from 'raw/ov_water.parquet' where subtype in ('ocean','physical','human_made','lake','reservoir')").fetchall()]; W=[g for g in W if 'Polygon' in g.geom_type]; WT=STRtree(W)
k,n=int(sys.argv[1]),int(sys.argv[2]); out=[]; show=[]
box=lambda a,w,h: cv2.boxFilter(a,-1,(w,h),normalize=True,borderType=cv2.BORDER_REFLECT)
for gi,g in enumerate(G):
    if gi%n!=k: continue
    x0,z0,x1,z1=[int(v) for v in g.bounds]; im,have=crop(x0,z0,x1-x0+1,z1-z0+1)
    if have.mean()<.5: continue
    H,Wd=im.shape[:2]; wm=np.zeros((H,Wd),np.uint8)
    for i in WT.query(g):
        for p in (W[i].geoms if hasattr(W[i],'geoms') else [W[i]]):
            q=shapely.clip_by_rect(p if p.is_valid else p.buffer(0),x0-9,z0-9,x1+9,z1+9)
            for r in ([q] if q.geom_type=='Polygon' else getattr(q,'geoms',[])):
                if r.geom_type=='Polygon' and not r.is_empty: cv2.fillPoly(wm,[np.round((np.asarray(t.coords)-[x0,z0])*2).astype(np.int32) for t in [r.exterior,*r.interiors]],1)
    dk=np.zeros((H,Wd),np.uint8)   # mapped docks: an empty finger is no boat
    for i in T.query(g,predicate='intersects'):
        q=S[i].buffer(.9) if S[i].geom_type=='LineString' else S[i]
        for r in (q.geoms if hasattr(q,'geoms') else [q]):
            if r.geom_type=='Polygon' and not r.is_empty: cv2.fillPoly(dk,[np.round((np.asarray(r.exterior.coords)-[x0,z0])*2).astype(np.int32)],1)
    sea=cv2.erode(wm,np.ones((3,3)),iterations=5); white=im.min(-1)
    al={}   # directions of the fingers, weighted by their number
    for i in T.query(g,predicate='intersects'):
        s=S[i]; a=np.asarray(s.coords if s.geom_type=='LineString' else (s.exterior if s.geom_type=='Polygon' else s.geoms[0].exterior).coords)
        for d in np.diff(a,axis=0):
            l=np.hypot(*d)
            if l<5 or l>26: continue
            q=int(round(np.degrees(np.arctan2(d[1],d[0]))%180/4))%45; al[q]=al.get(q,0)+min(l,14)
    tot=sum(al.values())
    if tot<30: continue
    ang=[]
    for q,v in sorted(al.items(),key=lambda t:-t[1]):
        if v<max(20,tot*.06): break
        if all(min(abs(q-e),45-abs(q-e))>2 for e in ang): ang.append(q)
    B0=im.max(-1).astype(np.float32); lo=im.min(-1).astype(np.float32); B0=np.where(wm>0,B0*.4+lo*.6,60).astype(np.float32); cand=[]
    for q in ang[:5]:
        for da in (-1.6,0,1.6):
            th=np.radians(q*4+da); R=np.array([[np.cos(th),np.sin(th)],[-np.sin(th),np.cos(th)]]); cor=np.array([[0,0],[Wd,0],[Wd,H],[0,H]],float)@R.T; mn=cor.min(0); sz=np.ceil((cor.max(0)-mn)*2).astype(int)
            A=np.hstack([R.T/2,(R.T@mn)[:,None]]); r=cv2.warpAffine(B0,A,tuple(int(v) for v in sz),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderValue=60)   # 0.25 m a pixel, boats lie along x
            c_=box(r,30,9); f1=np.roll(box(r,30,3),8,0); f2=np.roll(box(r,30,3),-8,0); sc=(c_-np.maximum(f1,f2))+.25*(c_-np.minimum(f1,f2)); ok=(c_>125)&(sc>22)&(cv2.dilate(sc,np.ones((7,17)))==sc)
            for j,i in np.argwhere(ok): cand.append((float(sc[j,i]+c_[j,i]*.12),i,j,A,th,r))
    cand.sort(key=lambda t:-t[0]); used=np.zeros((H,Wd),np.uint8); m=0
    for sc,i,j,A,th,r in cand:
        row=r[max(0,j-3):j+4].mean(0); lv=row[max(0,i-12):i+13].mean(); a=b=i
        while b+1<len(row) and row[b+1]>lv*.72 and b-i<44: b+=1
        while a>0 and row[a-1]>lv*.72 and i-a<44: a-=1
        L=(b-a+1)/4; 
        if L<5: continue
        L=min(L,17.); mi=(a+b)/2; col=r[:,max(0,i-8):i+9].mean(1); w=1
        while w<11 and j-w>0 and j+w<len(col)-1 and min(col[j-w],col[j+w])>lv*.70: w+=1
        wd=float(np.clip((2*w-1)/4*1.05,2.3,min(5.2,L*.42))); p=A[:,:2]@np.array([mi,j])+A[:,2]; u=np.array([np.cos(th),np.sin(th)]); v=np.array([-u[1],u[0]])
        poly=np.round(np.array([p+u*(L*.86*sa)+v*(wd*.8*sb) for sa,sb in((-1,-1),(1,-1),(1,1),(-1,1))])).astype(np.int32); t=np.zeros_like(used); cv2.fillPoly(t,[poly],1)
        if (used&t).sum()>.12*t.sum(): continue
        # a thin core along the middle: is it white, does it lie on a mapped dock, is it well out on the water
        core=np.zeros_like(used); cv2.polylines(core,[np.round(np.array([p-u*L*.7,p+u*L*.7])).astype(np.int32)],False,1,2); q=core>0
        if not q.any() or white[q].mean()<150 or (white[q]>185).mean()<.35 or dk[q].mean()>.5 or sea[q].mean()<.6: continue
        t2=np.zeros_like(used); cv2.fillPoly(t2,[np.round(np.array([p+u*(L*.95*sa)+v*(wd*.95*sb) for sa,sb in((-1,-1),(1,-1),(1,1),(-1,1))])).astype(np.int32)],1); used|=t2; m+=1
        # the pointed end is the bow: compare how wide the two ends are
        e=lambda s: float(np.mean([r[int(np.clip(j+o,0,r.shape[0]-1)),int(np.clip(mi+s*L*4*.40,0,r.shape[1]-1))] for o in (-5,-4,4,5)])); bow=1 if e(1)<e(-1) else -1; cc=im[int(np.clip(p[1],0,H-1)),int(np.clip(p[0],0,Wd-1))][::-1]
        x,z=x0+p[0]/2,z0+p[1]/2; d=u*bow; out.append([round(float(x),2),round(float(z),2),round(float(np.arctan2(d[0],d[1])),3),round(L,1),round(wd,1),*[int(v) for v in cc]])
        cv2.polylines(im,[np.round(np.array([p+u*(L*sa)+v*(wd*sb) for sa,sb in((-1,-1),(1,-1),(1.25*bow if bow>0 else 1,0),(1,1),(-1,1),(-1.25 if bow<0 else -1,0))])).astype(np.int32)],True,(0,0,255),1)
    print(gi,round(g.area/1e4,1),'ha',(x0,z0),[int(a*4) for a in ang[:5]],m,flush=True); cv2.imwrite(f'out/boats_{gi}.jpg',im)
json.dump(out,open(f'raw/boats_{k}.json','w')); print('total',len(out))
