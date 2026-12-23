# seamless square of coastal scrub seen from straight above.  python scrub.py outdir size metres samples threads
import sys; sys.path.insert(0,'bake'); from lib import *
import random
out,size,M,spp,thr=sys.argv[1],int(sys.argv[2]),float(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]); R=random.Random(5); s=fresh(spp,thr); os.makedirs(out,exist_ok=True); s.cycles.pixel_filter_type='BOX'
kinds=[]
for n,sc in (('searsia_burchellii',1.0),('didelta_spinosa',1.0),('searsia_lucida',1.1),('shrub_02',1.2)):
    for o in load(n):
        if max(o.dimensions)<.6: bpy.data.objects.remove(o); continue
        kinds.append((o,sc,max(o.dimensions.x,o.dimensions.y)/2,n)); o.hide_render=True; o.location=(0,0,0)
big=[k for k in kinds if k[3]=='searsia_burchellii']; mid=[k for k in kinds if k[3]!='searsia_burchellii']; placed=[]
def put(k,x,y,sc):
    o=k[0]; rz=R.uniform(0,6.28)
    for i in(-1,0,1):
        for j in(-1,0,1):
            X,Y=x+i*M,y+j*M
            if abs(X)>M/2+4 or abs(Y)>M/2+4: continue
            c=bpy.data.objects.new('c',o.data); c.location=(X,Y,-.05); c.rotation_euler=(R.uniform(-.1,.1),R.uniform(-.1,.1),rz); c.scale=(sc,)*3; s.collection.objects.link(c)
# clumps, with open ground between them
seeds=[(R.uniform(-M/2,M/2),R.uniform(-M/2,M/2),R.uniform(1.5,4.5)) for _ in range(int(M*M/14))]
n=0
for cx,cy,r in seeds:
    for _ in range(int(2+r*r*1.1)):
        a=R.uniform(0,6.28); d=r*math.sqrt(R.random()); x=(cx+math.cos(a)*d+M/2)%M-M/2; y=(cy+math.sin(a)*d+M/2)%M-M/2; k=R.choice(big if R.random()<.62 else mid); sc=k[1]*R.uniform(.55,1.05)*(1.1-.45*d/r)
        if any(min(abs(x-p[0]),M-abs(x-p[0]))**2+min(abs(y-p[1]),M-abs(y-p[1]))**2<((p[2]+k[2]*sc)*.36)**2 for p in placed): continue
        placed.append((x,y,k[2]*sc)); put(k,x,y,sc); n+=1
print('shrubs',n,flush=True); objs=[o for o in bpy.data.objects if o.type=='MESH' and not o.hide_render]; datas={o.data for o in objs}; orig={d:list(d.materials) for d in datas}
for mode in ('albedo','normal','ao','z'):
    cache={}
    for d in datas:
        for k,m in enumerate(orig[d]):
            if m not in cache:
                q=cache[m]=make(m,mode if mode!='z' else 'albedo',.5)
                if mode=='z':
                    t=q.node_tree; e=[a for a in t.nodes if a.type=='EMISSION'][0]; [t.links.remove(l) for l in list(e.inputs[0].links)]; g=t.nodes.new('ShaderNodeNewGeometry'); x=t.nodes.new('ShaderNodeSeparateXYZ'); u=t.nodes.new('ShaderNodeMath'); u.operation='DIVIDE'; u.inputs[1].default_value=3.; t.links.new(g.outputs['Position'],x.inputs[0]); t.links.new(x.outputs[2],u.inputs[0]); t.links.new(u.outputs[0],e.inputs[0])
            d.materials[k]=cache[m]
    camera(M/2,(0,0,0),math.pi/2-1e-5,0,30); shot(f'{out}/scrub_{mode}.png',size,size); print(mode,flush=True)
