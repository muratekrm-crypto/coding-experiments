import sys
from encode_img import *; from pack import *
import shapely.ops
sub=shapely.ops.substring
c=duckdb.connect(); sea,lake,pier=geoms(False); U=shapely.union_all([shapely.make_valid(g) for g in sea]); shapely.prepare(U)
CL={'motorway':0,'trunk':1,'primary':2,'secondary':3,'tertiary':4,'residential':5,'unclassified':5,'living_street':5}
recs=[]; br=[]
for id_,cl,sb,nm,fl,ar,b in c.execute("select id,class,subclass,name,road_flags,access_restrictions,wkb from 'raw/ov_roads.parquet' where subtype='road' and class in('motorway','trunk','primary','secondary','tertiary')").fetchall():
    g=to_xz(wkb.loads(bytes(b)))
    if g.geom_type!='LineString' or g.length<4: continue
    one=any((r.get('access_type')=='denied' and (r.get('when') or {}).get('heading')=='backward') for r in (ar or []))
    sp=sorted([tuple(f['between'] or (0,1)) for f in (fl or []) if 'is_bridge' in f['values']]); tun=[tuple(f['between'] or (0,1)) for f in (fl or []) if 'is_tunnel' in f['values']]
    cuts=[]; pos=0.
    for a,e in sp:
        s=sub(g,a,e,normalized=True)
        if s.intersection(U).length>=60 and s.length>40:
            if a>pos+1e-6: cuts.append((pos,a,0))
            cuts.append((a,e,1)); pos=e; br.append((nm,cl,sb,one,s))
    if pos<1-1e-6: cuts.append((pos,1.,0))
    for a,e,f in cuts:
        s=sub(g,a,e,normalized=True) if (a,e)!=(0.,1.) else g
        if s.geom_type=='LineString' and s.length>4: recs.append((CL[cl]|(8 if one else 0)|(16 if f else 0)|(32 if sb=='link' else 0),s))
for cl,sb,b in c.execute("select class,subclass,wkb from 'raw/ov_segment.parquet' where subtype='road' and class in('residential','unclassified','living_street')").fetchall():
    g=to_xz(wkb.loads(bytes(b)))
    if g.geom_type=='LineString' and g.length>12: recs.append((5,g))
def inreg(g): x,y,X,Y=g.bounds; return x>-24500 and y>-24500 and X<32700 and Y<32700
recs=[(f,shapely.simplify(g,1.6 if (f&7)<5 else 2.5)) for f,g in recs if inreg(g)]
def key(g): 
    x,z=g.coords[0]; return (int((z+24576)//2048),int((x+24576)//2048),int((z+24576)//256),int((x+24576)//256),x)
recs.sort(key=lambda r:key(r[1])); out=bytearray(struct.pack('<I',len(recs))); px=pz=0; nv=0
def vi(v):
    v=2*v if v>=0 else -2*v-1
    while v>127: out.append(v&127|128); v>>=7
    out.append(v)
for f,g in recs:
    q=np.round(np.asarray(g.coords)*2).astype(int); q=q[np.r_[True,np.any(np.diff(q,axis=0)!=0,1)]]; out.append(f); n=len(q); vi(n); nv+=n; sx,sz=px,pz
    for i,(x,z) in enumerate(q.tolist()):
        vi(x-px); vi(z-pz); px,pz=x,z
    px,pz=q[0].tolist()
print('roads',len(recs),'verts',nv,'raw',len(out)//1024,'png KB',png_bytes('out/roads.png',bytes(out),2048)//1024)
json.dump([dict(name=n,cls=cl,link=sb=='link',oneway=o,pts=[[round(a,1),round(b,1)] for a,b in shapely.simplify(s,.8).coords]) for n,cl,sb,o,s in br],open('raw/bridges.json','w'))
# centre lines of the bridges that the game builds by hand; the kind picks the builder in js/world/bridges.js
KIND={'San Mateo - Hayward Bridge':'smh','Richmond-San Rafael Bridge':'rsr','Dumbarton Bridge':'dum','Dwight D. Eisenhower Highway':'bay','Redwood Highway':'low','Bay Farm Island Bridge':'low','Park Street Bridge':'low','High Street':'low','Fruitvale Avenue':'low','J Hart Clinton Drive':'low','Southern Embarcadero Freeway':'fwy','John F Foran Freeway':'fwy',None:'fwy','3rd Street':'low','Illinois Street':'low','Bon Air Road':'low','Dennison Street':'low'}
out=[[KIND[r['name']],int(bool(r['oneway'])),int(bool(r['link'])),[[round(p[0]),round(p[1])] for p in r['pts']]] for r in json.load(open('raw/bridges.json')) if r['name'] in KIND]
json.dump(out,open('data/bridges.json','w'),separators=(',',':')); print('bridges',len(out))
