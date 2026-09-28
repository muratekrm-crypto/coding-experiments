"""Sample the USGS 1/3" DEM (A1's downloads, read-only) at local (x, z) points -> metres (NAVD88)."""
import sys, os, glob
import numpy as np, rasterio
sys.path.insert(0, os.path.dirname(__file__))
from common import xz2ll
DEM_DIR = os.environ.get('E_DEM', '/home/user/work/A1/dem')
_ds = None
def _open():
    global _ds
    if _ds is None: _ds = [rasterio.open(f) for f in sorted(glob.glob(f'{DEM_DIR}/USGS_13_*.tif'))]
    return _ds
def sample_ll(pts):
    out = np.full(len(pts), np.nan)
    for ds in _open():
        b = ds.bounds
        idx = [i for i, (lo, la) in enumerate(pts) if b.left <= lo < b.right and b.bottom <= la < b.top and np.isnan(out[i])]
        if not idx: continue
        vals = list(ds.sample([pts[i] for i in idx]))
        for i, v in zip(idx, vals): out[i] = float(v[0])
    return out
def sample_xz(xz):
    return sample_ll([xz2ll(x, z) for x, z in xz])
if __name__ == '__main__':
    a = list(map(float, sys.argv[1:])); print(sample_ll([(a[i], a[i + 1]) for i in range(0, len(a), 2)]))
