# Puts the finished files of out/ into data/ and writes data/index.json.   python build_index.py [data folder]
# A page may hold 512 files, so small ones that are needed together travel as one: a WebP picture (a small view of what is
# inside) that carries the files behind it, each in a chunk of its own. index.json says where each one lies: file, first byte, length.
import json, glob, os, re, shutil, struct, sys
import cv2, numpy as np
D=sys.argv[1] if len(sys.argv)>1 else 'data'; FILES=[]
def cp(a,b):
    if not os.path.exists(b) or open(a,'rb').read()!=open(b,'rb').read(): shutil.copyfile(a,b)
def chunk(t,d): return t+struct.pack('<I',len(d))+d+b'\0'*(len(d)%2)
def u24(n): return struct.pack('<I',n)[:3]
def pack(name,parts,view):
    """parts: paths; view: the picture that people see who open the file. Returns [number of the file, first byte, length] of every part"""
    h,w=view.shape[:2]; ok,b=cv2.imencode('.webp',view,[cv2.IMWRITE_WEBP_QUALITY,60]); b=b.tobytes(); i=b.index(b'VP8 '); n=struct.unpack('<I',b[i+4:i+8])[0]
    body=b'WEBP'+chunk(b'VP8X',b'\0\0\0\0'+u24(w-1)+u24(h-1))+b[i:i+8+n+n%2]; at=[]
    for p in parts: d=open(p,'rb').read(); at.append([len(FILES),8+len(body)+8,len(d)]); body+=chunk(b'PART',d)
    data=b'RIFF'+struct.pack('<I',len(body))+body; f=f'{D}/{name}'; os.makedirs(os.path.dirname(f),exist_ok=True); FILES.append(name)
    if not os.path.exists(f) or open(f,'rb').read()!=data: open(f,'wb').write(data)
    return at
def single(a,name): os.makedirs(os.path.dirname(f'{D}/{name}'),exist_ok=True); cp(a,f'{D}/{name}'); FILES.append(name); return [len(FILES)-1]
def small(p,n):
    a=cv2.imread(p,cv2.IMREAD_UNCHANGED); a=a if a.ndim==3 else cv2.cvtColor(a,cv2.COLOR_GRAY2BGR); return cv2.resize(a[...,:3],(n,n),interpolation=cv2.INTER_AREA)
def views(T,s,n=64):   # T: {(x,z): path} of squares s metres wide -> one small picture of them all
    x0=min(x for x,_ in T); z0=min(z for _,z in T); v=np.full((round((max(z for _,z in T)-z0)/s+1)*n,round((max(x for x,_ in T)-x0)/s+1)*n,3),90,np.uint8)
    for (x,z),p in T.items(): i,j=round((x-x0)/s)*n,round((z-z0)/s)*n; v[j:j+n,i:i+n]=small(p,n)
    return v
key=lambda f: tuple((lambda v: int(v) if v==int(v) else v)(float(v)) for v in os.path.basename(f)[:-5].split('_'))

# photos: 0.5 m in fours, 1 m in pairs, the rest one by one. 2 m ones are only needed where land has no 1 m photo
P={key(f):f for f in sorted(glob.glob('out/img/*.webp'))}; M=np.load('raw/mask_ocean.npy',mmap_mode='r')   # 4 m a cell from -24576, 0 = land
def land(x,z,s): i,j,n=(x+24576)//4,(z+24576)//4,s//4; q=np.asarray(M[max(j,0):max(j+n,0),max(i,0):max(i+n,0)]); return float((q==0).mean()) if q.size else 0.
for r,x,z in list(P):
    if r==2 and all((1,x+i,z+j) in P or land(x+i,z+j,2048)<.005 for i in (0,2048) for j in (0,2048)): del P[r,x,z]
img=[]
for r,nx,nz in ((.5,2,2),(1,2,1)):
    s=round(r*2048); L=[(x,z) for q,x,z in P if q==r]; ways=[]
    for ox in range(nx):
        for oz in range(nz):
            g={}; [g.setdefault(((x//s+ox)//nx,(z//s+oz)//nz),[]).append((x,z)) for x,z in L]; ways.append(g)
    for g in min(ways,key=len).values():   # the way that needs the fewest files
        g.sort(key=lambda t:(t[1],t[0])); x0,z0=min(x for x,_ in g),min(z for _,z in g); at=pack(f'img/{r}m_{x0}_{z0}.webp',[P[r,x,z] for x,z in g],views({t:P[(r,*t)] for t in g},s,96)); img+=[[r,x,z,*a] for (x,z),a in zip(g,at)]
img+=[[r,x,z,*single(f,f'img/{r}_{x}_{z}.webp')] for (r,x,z),f in P.items() if r>1]

for k in ('hi','core','far'): os.makedirs(f'{D}/dem',exist_ok=True); cp(f'out/dem_{k}.png',f'{D}/dem/{k}.png')
bld=[[*q[:2],q[4],q[5]] for q in json.load(open('out/bld/index.json'))]; os.makedirs(f'{D}/bld',exist_ok=True)
for q in bld: cp(f'out/bld/b_{q[0]}_{q[1]}.png',f'{D}/bld/{q[0]}_{q[1]}.png')
cp('out/roads.png',f'{D}/roads.png')

# what is needed close by, one file per 8192 m square: fine relief (two sizes), streets, trees
C={}; two=lambda f: tuple(map(int,re.findall(r'(-?\d+)_(-?\d+)\.',os.path.basename(f))[0]))
for f in sorted(glob.glob('out/rel/*.webp')): r,x,z=key(f); C.setdefault((x//8192,z//8192),{'rel':[]})['rel'].append((r,x,z,f))
for n,q in (('road','out/road/*.png'),('tree','out/tree/t_*.png')):
    for f in sorted(glob.glob(q)): C.setdefault(two(f),{'rel':[]})[n]=f
rel=[]; road=[]; tree=[]
for c in sorted(C):
    e=C[c]; R=e['rel']; w=[t for t in R if t[0]==4] or R; v=views({(x,z):f for _,x,z,f in w},w[0][0]*1024) if w else np.full((64,64,3),128,np.uint8)
    at=pack(f'near/{c[0]}_{c[1]}.webp',[t[3] for t in R]+[e[n] for n in ('road','tree') if n in e],v); rel+=[[*t[:3],*a] for t,a in zip(R,at)]; at=at[len(R):]
    for n,L in (('road',road),('tree',tree)):
        if n in e: L.append([*c,*at.pop(0)])

# house fronts and roofs, pictures of plants
art={}
for name,L in (('fronts512',[f'out/fac/fac512_{k}.webp' for k in ('c','ao','gl','pt','nx','ny')]),('fronts256',[f'out/fac/fac256_{k}.webp' for k in ('c','ao','gl','pt','nx','ny')]),('plants',['out/tree/tree_c.webp','out/tree/tree_g.webp','out/bush/bush_c.webp','out/bush/bush_g.webp'])):
    if os.path.exists(L[0]): a=cv2.imread(L[0]); at=pack(f'art/{name}.webp',L,cv2.resize(a,(256,max(1,round(256*a.shape[0]/a.shape[1]))),interpolation=cv2.INTER_AREA)); art|={os.path.basename(f)[:-5]:t for f,t in zip(L,at)}

G={'hi':(-12288,-12288,3073,4096,8,.1),'core':(-24576,-24576,3585,3585,16,.25),'far':(-131072,-131072,2049,2049,128,1.)}
json.dump({'dem':{k:dict(x0=v[0],z0=v[1],w=v[2],h=v[3],s=v[4],q=v[5]) for k,v in G.items()},'files':FILES,'img':img,'bld':bld,'rel':rel,'road':road,'tree':tree,'art':art},open(D+'/index.json','w'),separators=(',',':'))
for d in ('img','near','art'):   # nothing old stays behind
    for f in glob.glob(f'{D}/{d}/*'):
        if f'{d}/{os.path.basename(f)}' not in FILES: os.remove(f)
A=[f for f in glob.glob(D+'/**',recursive=True) if os.path.isfile(f)]
for d in sorted({os.path.relpath(f,D).split(os.sep)[0] for f in A}): L=[f for f in A if os.path.relpath(f,D).split(os.sep)[0]==d]; print(f'{d:14s}{len(L):4d}{sum(map(os.path.getsize,L))/1e6:8.1f} MB')
print('total',len(A),'files',round(sum(map(os.path.getsize,A))/1e6,1),'MB, largest',max((os.path.getsize(f),f) for f in A))
