# coarse imagery: 16 m over the core, 64 m over the whole horizon
import sys
import mosaic; from mosaic import *
fn='raw/naip_index_wide.json'
if os.path.exists(fn): ix=json.load(open(fn))
else:
    ix=[]
    for lon in np.arange(-123.95,-120.9,.5): ix+=search([float(lon),36.55,float(lon+.5),39.0],[2022,2022]); print(lon,len(ix),flush=True)
    seen=set(); ix=[f for f in ix if not (f[0] in seen or seen.add(f[0]))]; json.dump(ix,open(fn,'w'))
print('index',len(ix),flush=True)
def index(years): return ix
mosaic.index=index
res,x,z=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]); out=f'raw/img/{res}_{x}_{z}.npy'
if not os.path.exists(out):
    t=time.time(); a=np.zeros((4,2048,2048),np.uint8)
    # quarter windows keep the number of open files and the memory down
    for j in range(4):
        for i in range(4): a[:,j*512:j*512+512,i*512:i*512+512]=region(x+i*512*res,z+j*512*res,512,512,float(res),(2022,),threads=10); print(res,x,z,j,i,round(time.time()-t),flush=True)
    np.save(out,a)
