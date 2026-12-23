# everything that stands around besides houses, trees and streets: containers, cranes and ships of the port, piers and quays,
# power lines, tanks, masts, signals. python build_site.py out.png (needs raw/containers.json from find_containers.py)
import sys; sys.path.insert(0,'tools')
from common import *; from pack import png_bytes
import duckdb, shapely, numpy as np, json, struct, cv2
from shapely import wkb
from shapely.strtree import STRtree
O=-24576; SPAN=57344; c=duckdb.connect()
def to_xz(g): return shapely.transform(g,lambda a: np.stack([(a[:,0]-LON0)*MLON,-(a[:,1]-LAT0)*MLAT],1))
def rows(f,C,extra='null'): return [(k,to_xz(wkb.loads(bytes(w))),e) for k,w,e in c.execute(f"select class,wkb,{extra} from 'raw/{f}.parquet' where class in ({','.join(map(repr,C))})").fetchall()]
inside=lambda x,z: O+8<x<O+SPAN-8 and O+8<z<O+SPAN-8
SEC=[]
def sec(b): b=bytes(b); SEC.append(b+b'\0'*(-len(b)%4))
# ---- containers: place in quarter metres from (6144,-5632), direction, length+levels, colour 5-6-5
L=json.load(open('raw/containers.json')); A=np.array([[o[0],o[1]] for o in L]); lv=np.array([o[6] for o in L],float); th=np.array([o[2] for o in L])
from scipy.spatial import cKDTree
T=cKDTree(A); N=T.query_ball_point(A,13.5)
for _ in range(2):
    n2=lv.copy()
    for i,q in enumerate(N):
        q=[j for j in q if j!=i and abs(np.sin(th[i]-th[j]))<.2]
        if len(q)>2: n2[i]=max(lv[i],np.percentile(lv[q],75)-.35)
    lv=n2
rg=np.random.default_rng(5); lv=np.clip(np.round(lv-(lv>2.4)*rg.integers(0,2,len(lv))*(rg.random(len(lv))<.6)),1,6).astype(int); print('stacks',np.bincount(lv).tolist())
b=bytearray(struct.pack('<I',len(L)))
for o,v in zip(L,lv):
    lab=np.array([[o[4]]],np.uint8); r=cv2.cvtColor(lab,cv2.COLOR_LAB2RGB)[0,0].astype(int); b+=struct.pack('<HHBBH',round((o[0]-6144)*4),round((o[1]+5632)*4),int(round((o[2]%np.pi)/np.pi*256))&255,int(v)|(8 if o[3]<8 else 0),(r[0]>>3)<<11|(r[1]>>2)<<5|r[2]>>3)
sec(b)
# ---- cranes and moored ships, read off the photo along the quays: line, water edge, cranes (boom down first), ships (middle, off the line, length, beam, bow end, look)
QU=[((7644,-3416.9),(6806.5,-2888.8),-5,[620,750,772],[978],[(681,19,338,50,1,0)]),
 ((8550.2,-3335.6),(7669,-3432.5),5,[288],[78,127,852],[(348,28,337,43,1,1)]),
 ((9400.2,-4345),(8550.2,-3335.6),5,[1030,1088,1234],[70,150,188,217],[(1104,22,295,35,-1,2)]),
 ((8347.1,-2088.8),(10087.8,-1504.4),-5,[477,535,593,1555,1587,1661,1741,1778],[720,1807],[(543,19,305,44,-1,3),(1618,14,344,45,-1,4)]),
 ((10087.8,-1504.4),(11144,-1485.6),-12,[508,590,638],[808],[(156,6,268,36,-1,5),(570,12,265,35,-1,5)]),
 ((11612.8,-1666.9),(12237.8,-1645),8,[],[35,62,88,128],[(476,37,248,46,1,6)])]
C,S=[],[]
for p,q,e,down,up,ships in QU:
    p,q=np.array(p),np.array(q); u=(q-p)/np.hypot(*(q-p)); v=np.array([-u[1],u[0]])
    for l,k in ((down,1),(up,0)):
        for a in l: w=p+u*a+v*(e-18.5); C.append((*w,np.arctan2(v[0],v[1]),k))
    for a,o,ln,bm,bow,look in ships: w=p+u*a+v*max(o,e+bm/2+2.5); d=u*bow; S.append((*w,np.arctan2(d[0],d[1]),ln,bm,look))
sec(struct.pack('<I',len(C))+np.array(C,np.float32).tobytes()); sec(struct.pack('<I',len(S))+np.array(S,np.float32).tobytes())
# ---- single things: x z in metres, kind, direction (or radius), height, size
V=rows('ov_infrastructure',['power_line','minor_line'],"element_at(source_tags,'voltage')[1]"); lines=[]; dirs={}; key=lambda p:(round(p[0]),round(p[1]))
for k,g,vt in V:
    if g.geom_type!='LineString': continue
    a=np.asarray(g.coords); hv=2 if vt and vt.startswith('2') else 1 if k=='power_line' and not (vt or '').startswith('6') else 0
    for i in range(len(a)):
        d=(a[min(i+1,len(a)-1)]-a[max(i-1,0)]); dirs.setdefault(key(a[i]),[]).append((np.arctan2(d[0],d[1])%np.pi,hv))
    lines.append((hv,k,a))
P=[]
def pt(x,z,k,a=0,h=0,r=0):
    if inside(x,z): P.append((round(x-O),round(z-O),k,int(a)&255,int(np.clip(h,0,255)),int(np.clip(r,0,255))))
def heading(p):
    l=dirs.get(key(p)); 
    if not l: return 0,1
    s=np.arctan2(sum(np.sin(2*a) for a,_ in l),sum(np.cos(2*a) for a,_ in l))/2; return (s%np.pi)/np.pi*256,max(h for _,h in l)
B=[(to_xz(wkb.loads(bytes(w))),h) for w,h in c.execute("select wkb,height from 'raw/ov_building.parquet'").fetchall()]; BT=STRtree([g for g,_ in B])
for k,g,_ in rows('ov_infrastructure',['power_tower']): p=g.centroid; a,h=heading((p.x,p.y)); pt(p.x,p.y,0,a,{2:44,1:34,0:26}[h],h)
for k,g,_ in rows('ov_infrastructure',['power_pole','utility_pole','catenary_mast']): p=g.centroid; a,_=heading((p.x,p.y)); pt(p.x,p.y,1,a,11)
nt=0
for k,g,_ in rows('ov_infrastructure',['storage_tank','silo','water_tower']):
    p=g.centroid; r=np.sqrt(g.area/np.pi) if g.area>4 else (6 if k=='water_tower' else 5)
    if r<1.6: continue
    bh=[B[i][1] or 0 for i in BT.query(p) if B[i][0].contains(p)]; h={'storage_tank':min(15,max(5,4+r*.55)),'silo':18,'water_tower':30}[k]; h=max(h,max(bh,default=0)+.6); pt(p.x,p.y,{'storage_tank':2,'silo':2,'water_tower':3}[k],0,h*4,r*4); nt+=len(bh)>0
print('tanks inside a building outline',nt)
for k,g,_ in rows('ov_infrastructure',['communication_tower','mobile_phone_tower']): p=g.centroid; pt(p.x,p.y,4,hash((round(p.x),round(p.y)))&255,{'communication_tower':60,'mobile_phone_tower':28}[k])
for k,g,_ in rows('ov_infrastructure',['lighting']): p=g.centroid; pt(p.x,p.y,5,0,30)
for k,g,_ in rows('ov_infrastructure',['traffic_signals']): p=g.centroid; pt(p.x,p.y,6)
P.sort(key=lambda t:(t[2],t[1]>>10,t[0]>>10,t[1])); b=bytearray(struct.pack('<I',len(P)))
for t in P: b+=struct.pack('<HHBBBB',*t)
sec(b); print('things',np.bincount([t[2] for t in P]).tolist())
# wires: runs of places
R=[]
for hv,k,a in lines:
    if k=='minor_line' and len(a)<2: continue
    r=[]
    for x,z in a:
        if inside(x,z): r.append((round(x-O),round(z-O)))
        else:
            if len(r)>1: R.append((hv,k,r))
            r=[]
    if len(r)>1: R.append((hv,k,r))
b=bytearray(struct.pack('<I',len(R)))
for hv,k,r in R: b+=struct.pack('<HH',len(r),hv if k=='power_line' else 3)+b''.join(struct.pack('<HH',*q) for q in r)
sec(b); print('wires',len(R),sum(len(r) for *_,r in R))
# ---- decks over the water: kind 0 concrete pier, 1 timber pier, 2 floating dock, 3 rocks, 4 quay. outline(s) + triangles
import mapbox_earcut as ec
D=[]
def deck(g,kind,tol):
    for p in (g.geoms if hasattr(g,'geoms') else [g]):
        if p.geom_type!='Polygon' or p.area<5: continue
        p=p.simplify(tol)
        if p.is_empty or p.geom_type!='Polygon' or not inside(p.centroid.x,p.centroid.y): continue
        p=shapely.geometry.polygon.orient(p,1.); D.append((kind,[np.asarray(r.coords)[:-1] for r in [p.exterior,*[i for i in p.interiors if shapely.Polygon(i).area>20]]]))
for k,g,s in rows('ov_infrastructure',['pier'],"[coalesce(element_at(source_tags,'floating')[1],''),coalesce(element_at(source_tags,'surface')[1],'')]"):
    fl=s[0]=='yes'
    if g.geom_type=='LineString':
        if g.length<4: continue
        small=g.length<130 or fl; g=g.buffer(1.1 if small else 2.2,cap_style='flat',join_style='mitre'); deck(g,2 if small else 1,.15)
    elif g.geom_type in('Polygon','MultiPolygon'): deck(g,2 if fl or g.area<260 else 1 if s[1]=='wood' or g.area<1500 else 0,.25)
for k,g,_ in rows('ov_infrastructure',['breakwater']): deck(g.buffer(2.5) if 'Line' in g.geom_type else g,3,.8)
n0=len(D)
# quays: the shore where the ground behind it is paved
land=cv2.imread('out/land/land_g.png',0)>>4   # paved, 0-15
SH=[]; 
for st,w in c.execute("select subtype,wkb from 'raw/ov_water.parquet' where subtype='ocean'").fetchall():
    g=to_xz(wkb.loads(bytes(w))); g=shapely.clip_by_rect(g if g.is_valid else shapely.make_valid(g),O+20,O+20,O+SPAN-20,O+SPAN-20)
    if not g.is_empty: SH.append(g)
W=shapely.union_all(SH).simplify(.6); pv=lambda x,z: land[int(np.clip((z-O)/14,0,4095)),int(np.clip((x-O)/14,0,4095))]>=9; tot=0
shapely.prepare(W)
for p in (W.geoms if hasattr(W,'geoms') else [W]):
    if p.geom_type!='Polygon': continue
    for r in [p.exterior,*p.interiors]:
        a=np.asarray(shapely.segmentize(shapely.LineString(r.coords),14).coords); run=[]
        def flush():
            global tot
            if len(run)>2: l=shapely.LineString(run); tot+=l.length; q=l.buffer(13,join_style='mitre',cap_style='flat').difference(W); deck(q,4,.5)
            run.clear()
        for i in range(len(a)-1):
            m=(a[i]+a[i+1])/2; d=a[i+1]-a[i]; L_=np.hypot(*d)
            if L_<.01: continue
            n=np.array([-d[1],d[0]])/L_; ok=False
            for sg in (1,-1):
                e=m+n*sg*6
                if not W.contains(shapely.Point(e)): ok=pv(*(m+n*sg*18)) or pv(*(m+n*sg*30)); break
            if ok and abs(m[0]-O-SPAN/2)<SPAN/2-40 and abs(m[1]-O-SPAN/2)<SPAN/2-40:
                if not run: run.append(tuple(a[i]))
                run.append(tuple(a[i+1]))
            else: flush()
        flush()
print('decks',n0,'quays',len(D)-n0,round(tot/1000),'km')
D.sort(key=lambda d:(int(d[1][0][0][1]-O)//4096,int(d[1][0][0][0]-O)//4096)); b=bytearray(struct.pack('<I',len(D))); nv=0
for kind,R_ in D:
    o=np.floor(R_[0].min(0)-1); vt=np.concatenate(R_); q=np.round((vt-o)*8).astype(int)
    if q.max()>65535 or len(vt)>65535: print('too large',kind,q.max(),len(vt)); continue
    t=np.asarray(ec.triangulate_float64(vt,np.cumsum([len(r) for r in R_]))); nv+=len(vt); b+=struct.pack('<BBHffHH',kind,len(R_),0,*o,len(vt),len(t)//3)+b''.join(struct.pack('<H',len(r)) for r in R_)
    if len(b)%4: b+=b'\0'*(4-len(b)%4)
    b+=q.astype('<u2').tobytes()+t.astype('<u2').tobytes()
    if len(b)%4: b+=b'\0'*(4-len(b)%4)
sec(b); print('vertices',nv)
raw=struct.pack('<I',len(SEC))+b''.join(struct.pack('<I',len(s)) for s in SEC)+b''.join(SEC); print('raw',[len(s)//1024 for s in SEC],'KB  file',png_bytes(sys.argv[1],raw)//1024,'KB')
