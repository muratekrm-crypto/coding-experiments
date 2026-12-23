import sys,glob,os; sys.path.insert(0,'tools'); from encode_img import *
k,n=int(sys.argv[1]),int(sys.argv[2]); L=sorted(f for f in glob.glob('raw/img/*_*_*.npy') if 'tmp' not in f and not os.path.exists('out/img/'+os.path.basename(f)[:-4]+'.webp'))
for f in L[k::n]: print(*encode(f,{.5:44,1:50}[float(os.path.basename(f).split('_')[0])]),flush=True)
