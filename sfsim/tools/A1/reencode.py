"""Re-encode high-res imagery tiles from the lossless intermediates (WORK/stage/i_raw) with per-level WebP quality.
Usage: python3 reencode.py 6:70,7:72,8:70,9:70"""
import os, sys, glob
from PIL import Image
import concurrent.futures as cf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import WORK
q = {int(a): int(b) for a, b in (t.split(':') for t in sys.argv[1].split(','))}
def one(p):
    L = int(os.path.basename(p).split('_')[0])
    if L not in q: return 0
    o = f'{WORK}/stage/i/' + os.path.basename(p)[:-4] + '.webp'
    Image.open(p).save(o, 'WEBP', quality=q[L], method=6)
    return os.path.getsize(o)
with cf.ThreadPoolExecutor(2) as ex:
    tot = {}
    for p, s in zip(sorted(glob.glob(f'{WORK}/stage/i_raw/*.png')), ex.map(one, sorted(glob.glob(f'{WORK}/stage/i_raw/*.png')))):
        L = int(os.path.basename(p).split('_')[0]); tot[L] = tot.get(L, 0) + s
print({L: f'{v/1e6:.1f} MB' for L, v in sorted(tot.items())})
