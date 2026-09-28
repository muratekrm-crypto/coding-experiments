"""Download Satellogic EarthView TOA (4-band, 1 m, UTM 10N) tiles intersecting the high-res target rects."""
import os, sys, json, threading
import numpy as np, requests
import concurrent.futures as cf
from pyproj import Transformer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
B = 'https://satellogic-earthview.s3.us-west-2.amazonaws.com/'
SAT = f'{WORK}/sat'
RECTS = [(-12900, -13300, 2800, 2000), (-4400, 1900, 3900, 15500), (-14600, -16800, -7200, -10600)]
T = Transformer.from_crs(32610, 4326, always_xy=True)
tl = threading.local()
def sess():
    if not hasattr(tl, 's'): tl.s = requests.Session()
    return tl.s
def main():
    regs = json.load(open(f'{SAT}/regions_all.json'))
    want = []
    for reg, ks in regs.items():
        e, n = map(int, reg.split('_'))
        lon, lat = T.transform(np.array([e, e + 384, e, e + 384]), np.array([n, n, n - 384, n - 384]))
        x, z = lonlat_to_local(lon, lat)
        if not any(x.max() > a and x.min() < c and z.max() > b and z.min() < d for a, b, c, d in RECTS): continue
        for k, s in ks:
            if k.endswith('_TOA.tif'): want.append((reg, k))
    os.makedirs(f'{SAT}/toa', exist_ok=True)
    def get(rk):
        reg, k = rk
        p = f'{SAT}/toa/{reg}.tif'
        if os.path.exists(p): return 0
        for a in range(5):
            try:
                r = sess().get(B + k, timeout=120); r.raise_for_status()
                open(p + '.tmp', 'wb').write(r.content); os.replace(p + '.tmp', p); return len(r.content)
            except Exception: pass
        return -1
    with cf.ThreadPoolExecutor(32) as ex:
        res = list(ex.map(get, want))
    print('regions', len(want), 'MB', sum(r for r in res if r > 0) / 1e6, 'fail', sum(1 for r in res if r < 0))
if __name__ == '__main__':
    main()
