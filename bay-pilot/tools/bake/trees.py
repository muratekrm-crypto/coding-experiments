# pictures of every kind of tree from four heights.  python trees.py KIND size samples threads outdir [rows]
import sys; sys.path.insert(0,'bake'); from lib import *
import random
kind,size,spp,thr,out=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]; rows=[int(c) for c in (sys.argv[6] if len(sys.argv)>6 else '0123')]
ELEV=[math.radians(a) for a in (5,28,52,80)]; HALF=.74 if kind in ('broad','cypress') else .56; s=fresh(spp,thr); os.makedirs(out,exist_ok=True); R=random.Random(hash(kind)%1000 if False else sum(map(ord,kind)))
def pick(name,i):
    O=load(name); O.sort(key=lambda o:-o.dimensions.z); o=O[i]
    for q in O:
        if q is not o: bpy.data.objects.remove(q)
    return norm(o)
def norm(o):   # stands on the origin, one unit tall
    bpy.context.view_layer.update(); n=len(o.data.vertices); v=np.empty(n*3,np.float32); o.data.vertices.foreach_get('co',v); v=v.reshape(-1,3); M=np.array(o.matrix_world); v=v@M[:3,:3].T+M[:3,3]; H=v[:,2].max()-v[:,2].min(); low=v[v[:,2]<v[:,2].min()+H*.06]; c=low.mean(0); v=(v-[c[0],c[1],v[:,2].min()])/H
    o.data.vertices.foreach_set('co',v.astype(np.float32).ravel()); o.data.update(); o.matrix_world=Matrix(); bpy.context.view_layer.update(); return o
def copy(o,loc,sc,rot=(0,0,0)):
    q=bpy.data.objects.new('c',o.data); q.location=loc; q.scale=sc if hasattr(sc,'__len__') else (sc,)*3; q.rotation_euler=rot; s.collection.objects.link(q); return q
def crown(o,trunk):   # the same tree without its trunk, to be used as a clump of foliage
    for k,m in enumerate(o.data.materials):
        if m and m.name.split('.')[0]==trunk: h=bpy.data.materials.new('hide'); o.data.materials[k]=h
    return o
def limb(pts,r0,r1,mat):
    c=bpy.data.curves.new('l','CURVE'); c.dimensions='3D'; c.bevel_depth=1; c.bevel_resolution=3; p=c.splines.new('POLY'); p.points.add(len(pts)-1)
    for i,q in enumerate(pts): p.points[i].co=(*q,1); p.points[i].radius=r0+(r1-r0)*i/(len(pts)-1)
    o=bpy.data.objects.new('l',c); s.collection.objects.link(o); c.materials.append(mat); return o
def bark(col): m=bpy.data.materials.new('b'); m.use_nodes=True; [setattr(n.inputs['Base Color'],'default_value',(*col,1)) for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED']; return m
def bend(a,b,k=.06,n=7):
    a,b=Vector(a),Vector(b); d=Vector((R.uniform(-1,1),R.uniform(-1,1),R.uniform(-.2,.6)))*k; return [a.lerp(b,t)+d*math.sin(math.pi*t) for t in [i/(n-1) for i in range(n)]]
azs=(.3,2.3)
def build(v):
    for o in list(bpy.data.objects):
        if o.type in('MESH','CURVE'): bpy.data.objects.remove(o)
    if kind=='street': pick('tree_small_02',0)
    elif kind=='broad': pick('jacaranda_tree',0)
    elif kind=='oak': pick('island_tree_01',0)
    elif kind=='pine': pick('pine_tree_01',[0,2][v])
    elif kind=='fir': pick(*[('fir_tree_01',0),('fir_sapling_medium',0)][v])
    elif kind=='euca':   # tall pale trunk that forks, foliage in hanging clumps
        t=crown(pick('tree_small_02',0),'tree_small_02_trunk'); m=bark((.42,.36,.29)); tops=[]
        for i in range(4+v): a=i*2.4+R.uniform(-.3,.3)+v; d=R.uniform(.03,.15); z=.52+.12*i; tops.append((math.cos(a)*d,math.sin(a)*d,min(z,.9)))
        limb(bend((0,0,0),(tops[-1][0]*.4,tops[-1][1]*.4,.80),.03),.022,.008,m)
        for q in tops: limb(bend((0,0,q[2]*.55),q,.04),.012,.005,m)
        for i,q in enumerate(tops):
            for j in range(3): a=R.uniform(0,6.28); d=R.uniform(.02,.10); k=R.uniform(.26,.36); copy(t,(q[0]+math.cos(a)*d,q[1]+math.sin(a)*d,min(q[2]-.12+R.uniform(-.07,.07),.98-k)),(k,k,k),(R.uniform(-.3,.3),R.uniform(-.3,.3),R.uniform(0,6.3)))
        for j in range(3): a=R.uniform(0,6.28); k=.3; copy(t,(math.cos(a)*.03,math.sin(a)*.03,.99-k),(k*.9,k*.9,k),(0,0,a))
        t.hide_render=True
    elif kind=='cypress':   # dark, dense, wind-flattened crown on a short thick trunk
        t=crown(pick('island_tree_02',0),'island_tree_02'); m=bark((.16,.12,.09)); limb(bend((0,0,0),(.03,0,.62),.04),.035,.014,m)
        n=17
        for i in range(n):
            a=i*2.4+v; d=.04+.31*math.sqrt((i+.5)/n); z=.60-.24*(d/.35)**2+R.uniform(-.06,.05); k=R.uniform(.30,.40); q=(math.cos(a)*d,math.sin(a)*d,z)
            limb(bend((0,0,.24+.12*R.random()),(q[0],q[1],z+.10),.03),.011,.004,m)
            copy(t,(q[0],q[1],min(z-.04,.985-k*.95)),(k*1.15,k*1.15,k*.95),(R.uniform(-.2,.2),R.uniform(-.2,.2),R.uniform(0,6.3)))
        t.hide_render=True
    elif kind=='palm':
        me=bpy.data.meshes.new('p'); V=[];F=[]; date=v==1; n=70 if date else 46; L=.36 if date else .13; top=.70 if date else .90
        for i in range(n):
            u=(i+.5)/n; a=i*2.39996; droop=1.55 if date else 1.5; el=1.35-2.1*u if date else 1.25-2.3*u; prev=Vector((0,0,top)); dirh=Vector((math.cos(a),math.sin(a),0)); seg=16
            pts=[prev]; e=el
            for k in range(seg): e-=droop/seg*(.3+k/seg*1.2); prev=prev+(dirh*math.cos(e)+Vector((0,0,1))*math.sin(e))*(L/seg); pts.append(prev)
            side=Vector((-math.sin(a),math.cos(a),0))
            if date:
                for k in range(2,seg+1):
                    f=k/seg; w=.075*math.sin(math.pi*min(1,f*.9+.12))**.7; t=(pts[k]-pts[k-1]).normalized()
                    for h in (0,.33,.66):
                        c=pts[k-1].lerp(pts[k],h)
                        for sg in (-1,1): tip=c+side*sg*w+t*.045-Vector((0,0,.022+.02*R.random())); b=len(V); V+= [c-t*.003,c+t*.003,tip]; F.append((b,b+1,b+2))
            else:   # fan leaf: stalk and a pleated disc
                k=int(seg*.55); c=pts[k]; t=(pts[k+1]-pts[k]).normalized(); b=len(V); V+=[pts[0]-side*.0015,pts[0]+side*.0015,c]; F.append((b,b+1,b+2)); m2=22
                for q in range(m2):
                    g=(q+.5)/m2*3.9-1.95; d=(t*math.cos(g)+side*math.sin(g)); tip=c+d*.062*(1-.12*abs(g))-Vector((0,0,.016*abs(math.sin(g))+.006*R.random())); p=side*math.cos(g)-t*math.sin(g); mid=c+d*.036; b=len(V); V+=[c,mid-p*.0045,tip,mid+p*.0045]; F.append((b,b+1,b+2,b+3))
        me.from_pydata([tuple(q) for q in V],[],F); o=bpy.data.objects.new('p',me); s.collection.objects.link(o); me.materials.append(bark((.055,.095,.022) if date else (.075,.105,.035))); r=.022 if date else .0085; limb(bend((0,0,0),(0,0,top),0 if date else .02,12),r*1.15,r*.95,bark((.20,.15,.10)))
        if not date: limb([(0,0,top-.12),(0,0,top-.06),(0,0,top-.01)],.012,.03,bark((.22,.16,.09)))
        else: limb([(0,0,top-.05),(0,0,top-.01),(0,0,top+.02)],.03,.045,bark((.16,.11,.06)))
for v in [int(c) for c in os.environ.get('VAR','01')]:
    t0=time.time(); build(v) if (v==0 or kind in('pine','fir','euca','cypress','palm')) else None; objs=[o for o in bpy.data.objects if o.type in('MESH','CURVE') and not o.hide_render]; datas={o.data for o in objs}; orig={d:list(d.materials) for d in datas}
    for mode in ('albedo','normal','ao'):
        cache={}
        for d in datas:
            for k,m in enumerate(orig[d]):
                if m not in cache: cache[m]=make(m,mode,.10)
                d.materials[k]=cache[m]
        for r in rows: camera(HALF,(0,0,.5),ELEV[r],azs[v] if kind in('street','broad','oak') else .3+v); shot(f'{out}/{kind}_{v}_{r}_{mode}.png',size,size)
    for d in datas:
        for k,m in enumerate(orig[d]): d.materials[k]=m
    print(kind,v,round(time.time()-t0),'s',flush=True)
