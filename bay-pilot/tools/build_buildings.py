import sys
from common import *; from pack import *
import numpy as np, duckdb, shapely, time, struct, json, cv2
from shapely import wkb, STRtree
T0=time.time(); rng=np.random.default_rng(7)
def log(*a): print(f'[{time.time()-T0:5.1f}]',*a,flush=True)
c=duckdb.connect()
def to_xz_arr(g): return shapely.transform(g,lambda a: np.stack([(a[:,0]-LON0)*MLON,-(a[:,1]-LAT0)*MLAT],1))
CUSTOM={'Salesforce Tower','Sutro Tower','Transamerica Pyramid','Coit Tower','Alcatraz Main Cellhouse','Alcatraz Cellhouse','Palace of Fine Arts Rotunda','Palace of Fine Arts','San Francisco City Hall','City Hall','Oracle Park','Chase Center','San Francisco Tower','Marin Tower'}
rows=c.execute("select id,height,num_floors,min_height,subtype,class,roof_shape,name,has_parts,wkb from 'raw/ov_building.parquet'").fetchnumpy()
n=len(rows['id']); log('rows',n)
g=to_xz_arr(shapely.from_wkb(np.array([bytes(b) for b in rows['wkb']],object))); log('geom')
A=shapely.area(g); ce=shapely.centroid(g); X=shapely.get_x(ce); Z=shapely.get_y(ce)
def f(a,d=np.nan): 
    a=np.ma.filled(np.ma.masked_invalid(np.ma.asarray(a).astype(float)),np.nan); return a
H=f(rows['height']); F=f(rows['num_floors'])
cls=np.array([x if isinstance(x,str) else '' for x in np.ma.filled(rows['class'],'')]); sub=np.array([x if isinstance(x,str) else '' for x in np.ma.filled(rows['subtype'],'')])
nm=np.array([x if isinstance(x,str) else '' for x in np.ma.filled(rows['name'],'')]); hp=np.ma.filled(rows['has_parts'],False).astype(bool)
ids=np.asarray(rows['id'])
L=24576
ok=(np.abs(X-4096)<28672-20)&(np.abs(Z-4096)<28672-20)&(A>=24)&(cls!='houseboat')
log('in region',ok.sum(),'custom',[ (nm[i],round(X[i]),round(Z[i]),H[i],round(A[i])) for i in np.where(np.isin(nm,list(CUSTOM)))[0]])
json.dump([(nm[i],float(X[i]),float(Z[i]),None if np.isnan(H[i]) else float(H[i]),float(A[i]),cls[i],shapely.get_coordinates(g[i]).round(1).tolist() if A[i]>3000 or H[i]>60 else None) for i in np.where(nm!='')[0] if (H[i]>40 or A[i]>2500)],open('raw/named_buildings.json','w'))
ok&=~np.isin(nm,list(CUSTOM))
# towers and piers of the big bridges are modelled by hand
_br=[shapely.LineString(b['pts']) for b in json.load(open('raw/bridges.json')) if b['cls']=='motorway' and len(b['pts'])>1]
_t=STRtree(_br); _p,_q=_t.query(ce,predicate='dwithin',distance=48); _nb=np.zeros(n,bool); _nb[_p]=True
import pickle
_sea=shapely.union_all([shapely.make_valid(q) for q in pickle.load(open('raw/wgeom_0.pkl','rb'))[0]]); shapely.prepare(_sea); _cand=np.where(_nb)[0]; _in=shapely.contains(_sea,ce[_cand]); _drop=_cand[_in|(np.nan_to_num(H[_cand])>45)]
print('bridge parts dropped',[(nm[i],round(X[i]),round(Z[i]),H[i]) for i in _drop][:40]); ok[_drop]=False
_sw=np.where(ok&(A<4000))[0]; _sw=_sw[shapely.contains(_sea,ce[_sw])]; print('in sea',len(_sw),[(nm[i],round(X[i]),round(Z[i]),H[i],round(A[i])) for i in _sw[np.argsort(-A[_sw])][:25]])
# building parts replace their parents
p=c.execute("select building_id,height,min_height,num_floors,roof_shape,wkb from 'raw/ov_building_part.parquet'").fetchall()
parents={r[0] for r in p}; bad={ids[i] for i in np.where(np.isin(nm,list(CUSTOM)))[0]}
haspart=np.array([i in parents for i in ids]); ok&=~haspart
pg=to_xz_arr(shapely.from_wkb(np.array([bytes(r[5]) for r in p],object))); pH=np.array([r[1] if r[1] else (r[3] or 3)*3.3 for r in p],float); pM=np.array([r[2] or 0 for r in p],float); pok=np.array([r[0] not in bad for r in p])
idx=np.where(ok)[0]; log('use',len(idx),'parts',pok.sum())
G=np.concatenate([g[idx],pg[pok]]); a=shapely.area(G); ce=shapely.centroid(G); x=shapely.get_x(ce); z=shapely.get_y(ce)
h=np.concatenate([H[idx],pH[pok]]); fl=np.concatenate([F[idx],np.full(pok.sum(),np.nan)]); mh=np.concatenate([f(rows['min_height'])[idx],pM[pok]]); mh=np.nan_to_num(mh)
cl=np.concatenate([cls[idx],np.full(pok.sum(),'part')]); sb=np.concatenate([sub[idx],np.full(pok.sum(),'')])
h=np.where(np.isnan(h),np.where(np.isnan(fl),np.where(a>900,8.,np.where(a<60,3.,5.5)),fl*3.2),h); h=np.clip(h,2.2,340)
keep=(np.abs(x-4096)<28672-20)&(np.abs(z-4096)<28672-20)&(a>=24)
# ballpark and Palace of Fine Arts are modelled by hand, with everything that belongs to them
keep&=~((x-2680)**2+(z-165)**2<136**2)&~((x-2566)**2+(z-246)**2<30**2)&~((x+2535)**2+(z+2540)**2<118**2)
G,a,x,z,h,mh,cl,sb=[q[keep] for q in (G,a,x,z,h,mh,cl,sb)]; N=len(a); log('N',N)
insf=(x>-8700)&(x<5600)&(z>-3900)&(z<8100)
# land use
lu=c.execute("select subtype,class,wkb from 'raw/ov_land_use.parquet' where class in('industrial','retail','commercial','residential','railway','military','school','university')").fetchall()
LU=to_xz_arr(shapely.from_wkb(np.array([bytes(r[2]) for r in lu],object))); code={'industrial':1,'railway':1,'retail':2,'commercial':2,'residential':3,'military':4,'school':5,'university':5}
luc=np.array([code[r[1]] for r in lu]); tr=STRtree(LU); pi,qi=tr.query(ce[keep],predicate='within'); lz=np.zeros(N,int); o=np.argsort(-shapely.area(LU)[qi]); lz[pi[o]]=luc[qi[o]]; log('landuse',np.bincount(lz))
r=rng.random(N); st=np.zeros(N,int)      # 0 detached house
st[insf]=1
resid=np.isin(cl,['house','detached','residential','semidetached_house','terrace','garage','shed','bungalow','static_caravan','cabin'])
big=(a>420)|(h>14); st[big&~resid]=2
st[np.isin(cl,['apartments','dormitory','hotel'])]=2
st[(np.isin(cl,['commercial','retail','supermarket','school','kindergarten','office','civic','public','church','hospital','university','college'])|((lz==2)|(lz==5))&(a>250))&(h<24)]=3
st[(np.isin(cl,['industrial','warehouse','hangar','manufacture','storage_tank'])|((lz==1)&(a>300)))&(h<24)]=4
st[(a>2600)&(h<13)&(st==2)]=4
tall=h>=32; st[tall]=np.where(r[tall]<.55,5,6); st[tall&(h>150)]=np.where(r[tall&(h>150)]<.35,5,6)
log('style',np.bincount(st,minlength=8))
# oriented boxes
ob=shapely.oriented_envelope(G); cc=np.full((N,5,2),np.nan); isP=shapely.get_type_id(ob)==3; cc[isP]=shapely.get_coordinates(ob[isP]).reshape(-1,5,2)
e1=cc[:,1]-cc[:,0]; e2=cc[:,2]-cc[:,1]; l1=np.hypot(*e1.T); l2=np.hypot(*e2.T); oc=(cc[:,0]+cc[:,2])/2; oa=l1*l2; ratio=a/oa; log('obb',np.nanpercentile(ratio,[5,25,50,75,95]).round(2))
box=isP&(mh<1)&(np.maximum(l1,l2)<62)&(h<24)&(((ratio>.84)&(a<900))|((ratio>.62)&(a<380)&(st<2))|((ratio>.72)&(a<520)))&(cl!='part')
log('boxes',box.sum(),'poly',(~box).sum())
# street-facing direction
rd=c.execute("select wkb from 'raw/ov_segment.parquet' where subtype='road' and class in('residential','tertiary','secondary','primary','unclassified','living_street','trunk')").fetchnumpy()['wkb']
RD=to_xz_arr(shapely.from_wkb(np.array([bytes(b) for b in rd],object))); tr=STRtree(RD); bi=np.where(box)[0]; pts=shapely.points(oc[bi]); (ii,jj)=tr.query_nearest(pts,all_matches=False)
near=np.zeros(N,int); near[bi[ii]]=jj; q=shapely.line_interpolate_point(RD[near[bi]],shapely.line_locate_point(RD[near[bi]],pts)); dv=np.stack([shapely.get_x(q),shapely.get_y(q)],1)-oc[bi]
u1=e1[bi]/l1[bi,None]; u2=e2[bi]/l2[bi,None]; d1=(dv*u1).sum(1); d2=(dv*u2).sum(1); fr1=np.abs(d1)/np.hypot(*dv.T).clip(.1)>np.abs(d2)/np.hypot(*dv.T).clip(.1)
fr=np.where(fr1[:,None],u1*np.sign(d1+1e-6)[:,None],u2*np.sign(d2+1e-6)[:,None]); depth=np.where(fr1,l1[bi],l2[bi]); width=np.where(fr1,l2[bi],l1[bi])
sc=np.sqrt(np.clip(ratio[bi],.6,1)); depth=depth*sc; width=width*sc
ang=np.arctan2(fr[:,0],fr[:,1]); log('front')          # yaw: local +Z -> street
# ground
hi=np.load('raw/final_hi.npy'); co=np.load('raw/final_core.npy')
def ground(px,pz):
    v=cv2.remap(co,((px+24576)/16).astype(np.float32).reshape(-1,1),((pz+24576)/16).astype(np.float32).reshape(-1,1),cv2.INTER_LINEAR).ravel()
    m=(px>-12288)&(px<12288)&(pz>-12288)&(pz<20464)
    if m.any(): v[m]=cv2.remap(hi,((px[m]+12288)/8).astype(np.float32).reshape(-1,1),((pz[m]+12288)/8).astype(np.float32).reshape(-1,1),cv2.INTER_LINEAR).ravel()
    return v
def remap_big(px,pz):
    out=np.empty(len(px),np.float32)
    for s in range(0,len(px),30000): out[s:s+30000]=ground(px[s:s+30000],pz[s:s+30000])
    return out
gc=remap_big(x,z)
rx,rz=fr[:,1],-fr[:,0]
gm=np.min([remap_big(oc[bi,0]+sx*rx*width/2+sz*fr[:,0]*depth/2,oc[bi,1]+sx*rz*width/2+sz*fr[:,1]*depth/2) for sx in(-1,1) for sz in(-1,1)],0)
base_b=np.minimum(gm,gc[bi])-.3; top_b=gc[bi]+h[bi]; hb=np.clip(top_b-base_b,2.2,63)
roof=np.zeros(len(bi),int); s_=st[bi]; r1=rng.random(len(bi)); r2=rng.random(len(bi))
roof[(s_==0)]=np.where(r1[s_==0]<.55,1,2)            # 1 gable, 2 hip, 0 flat
vic=(s_==1)&(h[bi]>6)&(r1<.28); roof[vic]=1
roof[(s_==0)&(a[bi]>420)]=0
seed=rng.integers(0,32,len(bi))
def morton(ix,iz):
    def sp(v): v=v.astype(np.uint32); v=(v|v<<8)&0x00FF00FF; v=(v|v<<4)&0x0F0F0F0F; v=(v|v<<2)&0x33333333; return (v|v<<1)&0x55555555
    return sp(ix)|(sp(iz)<<1)
C=1024; bx=oc[bi,0]; bz=oc[bi,1]; bcx=np.floor(bx/C).astype(int); bcz=np.floor(bz/C).astype(int)
px=np.round((bx-bcx*C)*32).astype(int).clip(0,32767); pz=np.round((bz-bcz*C)*32).astype(int).clip(0,32767)
key=morton(px>>9,pz>>9)
# polygons
pidx=np.where(~box)[0]; PG=shapely.simplify(G[pidx],.7); bigp=[]
vb=[]
def varint(out,v):
    while v>127: out.append(v&127|128); v>>=7
    out.append(v)
zz=lambda v: 2*v if v>=0 else -2*v-1
polyrec={}
for k,i in enumerate(pidx):
    gg=PG[k]
    for part in ([gg] if gg.geom_type=='Polygon' else list(getattr(gg,'geoms',[]))):
        if part.geom_type!='Polygon' or part.area<20: continue
        part=shapely.geometry.polygon.orient(part,1.0)
        rings=[np.asarray(part.exterior.coords)[:-1]]+[np.asarray(rr.coords)[:-1] for rr in part.interiors if shapely.Polygon(rr).area>60]
        ccx=int(np.floor(x[i]/C)); ccz=int(np.floor(z[i]/C)); polyrec.setdefault((ccx,ccz),[]).append((i,rings))
allp=[(i,rings) for v in polyrec.values() for i,rings in v]
cat=np.concatenate([rr[0] for _,rr in allp]); gv=remap_big(cat[:,0],cat[:,1]); off=np.cumsum([0]+[len(rr[0]) for _,rr in allp]); pmin={}
k=0
for key2,v in polyrec.items():
    for m,(i,rings) in enumerate(v): pmin[(key2,m)]=float(gv[off[k]:off[k+1]].min()); k+=1
log('poly records',k,'verts',len(cat))
R=8192; files={}
for cx,cz in set(zip(bcx.tolist(),bcz.tolist()))|set(polyrec): files.setdefault((int(np.floor(cx*C/R)),int(np.floor(cz*C/R))),[]).append((cx,cz))
tot=0; index=[]
order=np.lexsort((key,bcx,bcz)); o_cx=bcx[order]; o_cz=bcz[order]
from collections import defaultdict
by=defaultdict(list)
for j,oo in enumerate(order): by[(bcx[oo],bcz[oo])].append(oo)
for (fx,fz),chs in sorted(files.items()):
    chs.sort(key=lambda t:(t[1],t[0])); head=bytearray(struct.pack('<I',len(chs))); cols=[[] for _ in range(9)]; pb=bytearray()
    for cx,cz in chs:
        ii=np.array(by.get((cx,cz),[]),int); pl=polyrec.get((cx,cz),[]); start=len(pb)
        for m,(i,rings) in enumerate(pl):
            b=pmin[((cx,cz),m)]-.5; top=gc[i]+h[i]; b2=b if mh[i]<1 else gc[i]+mh[i]
            pb.append(st[i]|(int(rng.integers(0,32))<<3)); pb+=struct.pack('<HH',int(round((b2+20)*10)),int(round(max(top-b2,2.2)*10))); varint(pb,len(rings)); lx=ly=0
            for rr in rings:
                q=np.round((rr-[cx*C,cz*C])*8).astype(int); d=np.any(np.diff(q,axis=0,prepend=q[-1:])!=0,axis=1); q=q[d]; varint(pb,len(q))
                for vx,vz in q.tolist(): varint(pb,zz(vx-lx)); varint(pb,zz(vz-ly)); lx,ly=vx,vz
        head+=struct.pack('<hhHHI',cx,cz,len(ii),len(pl),len(pb)-start)
        if len(ii):
            dx=np.diff(px[ii],prepend=0); dz=np.diff(pz[ii],prepend=0); z1=np.where(dx>=0,2*dx,-2*dx-1); z2=np.where(dz>=0,2*dz,-2*dz-1)
            an=np.round((ang[ii]%(2*np.pi))/(2*np.pi)*1024).astype(int)%1024; w16=an|(roof[ii]<<10)|(s_[ii]<<13)
            bq=np.round((base_b[ii]+20)*10).astype(int); db=np.diff(bq,prepend=0); z3=np.where(db>=0,2*db,-2*db-1)
            for col,v in zip(cols,[z1,z2,(np.round(width[ii]*4)).clip(4,255),(np.round(depth[ii]*4)).clip(4,255),w16,np.round(hb[ii]*4).clip(8,255),z3,seed[ii]]): col.append(v.astype(np.int64))
    body=bytearray()
    if cols[0]:
        for ci,col in enumerate(cols[:8]):
            v=np.concatenate(col); body+=(v&255).astype(np.uint8).tobytes()
            if ci in(0,1,4,6): body+=((v>>8)&255).astype(np.uint8).tobytes()
            if ci in(0,1): body+=((v>>16)&255).astype(np.uint8).tobytes()
    data=bytes(head)+bytes(body)+bytes(pb); s=png_bytes(f'out/bld/b_{fx}_{fz}.png',data,1024); tot+=s; index.append([fx,fz,len(data),s,sum(len(by.get(q,[])) for q in chs),sum(len(polyrec.get(q,[])) for q in chs)])
json.dump(index,open('out/bld/index.json','w')); log('files',len(files),'total KB',tot//1024); print(sorted(index,key=lambda q:-q[3])[:6])
