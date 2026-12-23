import sys
from encode_img import *
c=duckdb.connect(); 
AP={'KSFO':(3400,18000,3300),'KOAK':(17600,6800,3600),'KHWD':(26300,13400,1700),'KSQL':(15000,29750,900),'KHAF':(-7150,29590,1200)}
def near(x,z):
    for k,(a,b,r) in AP.items():
        if (x-a)**2+(z-b)**2<r*r: return k
tw={k:[] for k in AP}; gates={k:[] for k in AP}
for cl,b,ref in c.execute("select class,wkb,source_tags['ref'] from 'raw/ov_infrastructure.parquet' where class in('taxiway','taxilane')").fetchall():
    g=to_xz(wkb.loads(bytes(b)))
    if g.geom_type!='LineString' or g.length<25: continue
    k=near(g.centroid.x,g.centroid.y)
    if k: tw[k].append([1 if cl=='taxiway' else 0]+[round(v,1) for p in shapely.simplify(g,.5).coords for v in p])
B=[to_xz(wkb.loads(bytes(b))) for b, in c.execute("select wkb from 'raw/ov_building.parquet' where (class='transportation' or name ilike '%terminal%' or name ilike '%concourse%' or name ilike '%boarding area%')").fetchall()]
B=[b for b in B if b.area>1500 and near(b.centroid.x,b.centroid.y)]; print('terminals',[(round(b.centroid.x),round(b.centroid.y),round(b.area)) for b in B]); T=shapely.union_all([b.buffer(.5) for b in B])
for b,ref in c.execute("select wkb,source_tags['ref'] from 'raw/ov_infrastructure.parquet' where class='airport_gate'").fetchall():
    g=to_xz(wkb.loads(bytes(b))).centroid; k=near(g.x,g.y)
    if not k: continue
    q=shapely.ops.nearest_points(T.boundary,g)[0]; d=np.array([g.x-q.x,g.y-q.y]); L=np.hypot(*d); ins=T.contains(g)
    if L>60: continue
    if L<1.5:
        # normal from a small probe
        best=None
        for a in np.linspace(0,2*np.pi,24,endpoint=False):
            v=np.array([np.cos(a),np.sin(a)]); n=T.intersection(shapely.LineString([(q.x,q.y),(q.x+v[0]*30,q.y+v[1]*30)])).length
            if best is None or n<best[0]: best=(n,v)
        o=best[1]
    else: o=(-d if ins else d)/L
    gates[k].append((q.x,q.y,o[0],o[1]))
out={}
for k in AP:
    G=[]
    for x,z,ox,oz in gates[k]:
        px,pz=x+ox*27,z+oz*27   # fuselage centre of a 38 m airliner
        if any(np.hypot(px-a[0],pz-a[1])<37 for a in G) or T.distance(shapely.Point(px,pz))<13: continue
        G.append((round(px,1),round(pz,1),round(float(np.arctan2(-ox,-oz)),3)))
    out[k]=dict(taxi=tw[k],gates=G); print(k,len(tw[k]),len(gates[k]),len(G))
R={'KSFO':[['10L','28R',2343.7,16788.9,5454.0,18432.9,61],['10R','28L',2370.3,17061.7,5429.9,18678.7,61],['01L','19R',3259.1,19110.1,4350.2,17037.1,61],['01R','19L',3429.6,19274.6,4656.7,16945.9,61]],
'KOAK':[['12','30',15670.1,6652.9,18123.0,8712.9,46],['10L','28R',17427.1,5498.6,18954.3,6120.8,46],['10R','28L',17097.1,5692.1,18849.1,6406.9,46],['15','33',17369.8,4406.2,17646.4,5398.1,23]],
'KHWD':[['10R','28L',25564.3,13092.3,26891.6,13854.9,46],['10L','28R',25788.9,13044.9,26606.5,13515.6,23]],'KHAF':[['12','30',-7670.2,29029.1,-6633.4,30142.4,46]],'KSQL':[['12','30',14755.3,29470.6,15280.2,30054.9,23]]}
NM={'KSFO':'San Francisco','KOAK':'Oakland','KHWD':'Hayward','KHAF':'Half Moon Bay','KSQL':'San Carlos'}
for k in out: out[k]['name']=NM[k]; out[k]['rwy']=R[k]
json.dump(out,open('data/airports.json','w'),separators=(',',':')); print(os.path.getsize('data/airports.json')//1024,'KB')
