import json,glob,os,re,shutil,sys
D='data'
for d in('img','dem','bld','tree','rel','road'): os.makedirs(f'{D}/{d}',exist_ok=True)
def cp(a,b):
    if not os.path.exists(b) or os.path.getsize(a)!=os.path.getsize(b) or os.path.getmtime(a)>os.path.getmtime(b): shutil.copyfile(a,b)
img=[]
for f in sorted(glob.glob('out/img/*.webp')):
    r,x,z=(float(v) for v in os.path.basename(f)[:-5].split('_')); r,x,z=int(r) if r>=1 else r,int(x),int(z); img.append([r,x,z]); cp(f,f'{D}/img/{r}_{x}_{z}.webp')
G={'hi':(-12288,-12288,3073,4096,8,.1),'core':(-24576,-24576,3585,3585,16,.25),'far':(-131072,-131072,2049,2049,128,1.)}
for k in G: cp(f'out/dem_{k}.png',f'{D}/dem/{k}.png')
bld=[]
for q in json.load(open('out/bld/index.json')): bld.append([q[0],q[1],q[4],q[5]]); cp(f'out/bld/b_{q[0]}_{q[1]}.png',f'{D}/bld/{q[0]}_{q[1]}.png')
tree=[]
for f in sorted(glob.glob('out/tree/t_*.png')):
    a,b=map(int,re.findall(r't_(-?\d+)_(-?\d+)',f)[0]); tree.append([a,b]); cp(f,f'{D}/tree/{a}_{b}.png')
rel=[]
for f in sorted(glob.glob('out/rel/*.webp')):
    r,x,z=map(int,os.path.basename(f)[:-5].split('_')); rel.append([r,x,z]); cp(f,f'{D}/rel/{r}_{x}_{z}.webp')
road=[]
for f in sorted(glob.glob('out/road/*.png')):
    a,b=map(int,re.findall(r'(-?\d+)_(-?\d+)\.png',f)[0]); road.append([a,b]); cp(f,f'{D}/road/{a}_{b}.png')
cp('out/roads.png',f'{D}/roads.png')
json.dump({'dem':{k:dict(x0=v[0],z0=v[1],w=v[2],h=v[3],s=v[4],q=v[5]) for k,v in G.items()},'img':img,'bld':bld,'tree':tree,'rel':rel,'road':road},open(D+'/index.json','w'),separators=(',',':'))
tot=0
for d in('img','dem','bld','tree','rel','road'): s=sum(os.path.getsize(f) for f in glob.glob(f'{D}/{d}/*')); tot+=s; print(d,len(os.listdir(f'{D}/{d}')),round(s/1e6,1),'MB')
print('total',round(tot/1e6,1))
