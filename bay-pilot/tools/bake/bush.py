# pictures of coastal bushes and of rocks from four heights.  python bush.py COLUMN size samples threads outdir
# columns 0-3 bushes, 4-5 boulders, 6-7 low clumps (sage, dry grass)
import sys; sys.path.insert(0,'bake'); from lib import *
import random
col,size,spp,thr,out=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]; ELEV=[math.radians(a) for a in (5,28,52,80)]; R=random.Random(11+col); s=fresh(spp,thr); os.makedirs(out,exist_ok=True)
def norm(o):   # stands on the origin, one unit wide
    bpy.context.view_layer.update(); n=len(o.data.vertices); v=np.empty(n*3,np.float32); o.data.vertices.foreach_get('co',v); v=v.reshape(-1,3); M=np.array(o.matrix_world); v=v@M[:3,:3].T+M[:3,3]; W=max(np.ptp(v[:,0]),np.ptp(v[:,1])); c=(v.min(0)+v.max(0))/2; v=(v-[c[0],c[1],v[:,2].min()])/W
    o.data.vertices.foreach_set('co',v.astype(np.float32).ravel()); o.data.update(); o.matrix_world=Matrix(); o.hide_render=True; return o
def get(name,least=.5):
    L=[]
    for o in load(name):
        if max(o.dimensions)<least: bpy.data.objects.remove(o); continue
        L.append(norm(o))
    return L
def copy(o,loc,sc,rot): q=bpy.data.objects.new('c',o.data); q.location=loc; q.scale=sc; q.rotation_euler=rot; s.collection.objects.link(q)
def mound(kinds,n,W,H,k0,k1):   # a rounded clump: many shrubs, tall in the middle, low at the edge
    for i in range(n):
        u=math.sqrt((i+.5)/n); a=i*2.39996+R.uniform(-.4,.4); x,y=math.cos(a)*u*W*.36,math.sin(a)*u*W*.36*R.uniform(.8,1.1); h=H*(1-.62*u*u)*R.uniform(.82,1.12); o=R.choice(kinds); z=max(v.co.z for v in o.data.vertices); k=R.uniform(k0,k1)*(1.08-.25*u)
        copy(o,(x,y,-.04),(k,k,h/z),(R.uniform(-.22,.22)+math.sin(a)*-.25*u,R.uniform(-.22,.22)+math.cos(a)*.25*u,R.uniform(0,6.28)))
t0=time.time()
if col<4: A=get('searsia_burchellii'); B=get('searsia_lucida') if col in(1,3) else []; C=get('shrub_02') if col==2 and os.path.isdir('assets/ph/shrub_02') else []; mound(A+B+C,[19,24,20,27][col],1,[.62,.52,.70,.46][col],.36,.50)
elif col<6:
    L=get('namaqualand_boulders_01',.4)+get('boulder_01',.4)+get('namaqualand_boulder_02',.4); L.sort(key=lambda o:-len(o.data.vertices))
    for i,(x,y,k) in enumerate([(0,0,.72),(.30,.12,.40),(-.27,-.16,.34),(.10,-.33,.26),(-.18,.30,.22)] if col==4 else [(0,.05,.86),(-.36,-.12,.28),(.33,-.22,.24)]): copy(L[(i+col*2)%len(L)],(x,y,-.10*k),(k,k,k*R.uniform(.75,1.05)),(R.uniform(-.15,.15),R.uniform(-.15,.15),R.uniform(0,6.28)))
else: A=get('didelta_spinosa',.3); mound(A,[16,11][col-6],1,[.34,.42][col-6],.30,.44)
objs=[o for o in bpy.data.objects if o.type=='MESH' and not o.hide_render]; datas={o.data for o in objs}; orig={d:list(d.materials) for d in datas}
for mode in ('albedo','normal','ao'):
    cache={}
    for d in datas:
        for k,m in enumerate(orig[d]):
            if m not in cache: cache[m]=make(m,mode,.16)
            d.materials[k]=cache[m]
    for r in range(4): camera(.56,(0,0,.28),ELEV[r],.3+col); shot(f'{out}/bush_{col}_{r}_{mode}.png',size,size)
print(col,len(objs),round(time.time()-t0),'s',flush=True)
