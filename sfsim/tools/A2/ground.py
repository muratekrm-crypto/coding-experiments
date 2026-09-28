"""Ground / surface model for the A2 pipeline.

LiDAR rasters from A1 ($A2_LIDAR/tiles/<i>_<j>.npz, 0.5 m, L7 tiles; see /home/user/work/lidar/README.md) where
finished (STATUS.json), else the Terrarium z15 mosaic (dem.py). Heights in metres MSL (NAVD88).
"""
import os, json, collections, threading
import numpy as np
from common import *
from dem import Terrarium

CELL = 0.5
N = 2048


class LidarTiles:
    def __init__(self, max_cached=24):
        self.max_cached = max_cached
        self.cache = collections.OrderedDict()
        self.lock = threading.Lock()
        self.reload_status()

    def reload_status(self):
        p = os.path.join(LIDAR, 'STATUS.json')
        try: st = json.load(open(p)).get('tiles', {})
        except Exception: st = {}
        self.status = {k: v for k, v in st.items() if not v.get('empty') and os.path.exists(os.path.join(LIDAR, 'tiles', k + '.npz'))}

    def has(self, i, j): return f'{i}_{j}' in self.status

    def dataset(self, i, j): return self.status.get(f'{i}_{j}', {}).get('dataset')

    def get(self, i, j, key):
        k = (i, j, key)
        with self.lock:
            if k in self.cache:
                self.cache.move_to_end(k); return self.cache[k]
        if not self.has(i, j): return None
        with np.load(os.path.join(LIDAR, 'tiles', f'{i}_{j}.npz')) as z:
            a = z[key]
        with self.lock:
            self.cache[k] = a
            while len(self.cache) > self.max_cached: self.cache.popitem(last=False)
        return a

    def heights(self, i, j, key):
        k = (i, j, key + ':f')
        with self.lock:
            if k in self.cache:
                self.cache.move_to_end(k); return self.cache[k]
        a = self.get(i, j, key)
        if a is None: return None
        h = (-300.0 + 0.025 * a.astype(np.float32))
        with self.lock:
            self.cache.pop((i, j, key), None)
            self.cache[k] = h
            while len(self.cache) > self.max_cached: self.cache.popitem(last=False)
        return h


def _bilinear(a, fr, fc):
    fr = np.clip(fr, 0, N - 1.001); fc = np.clip(fc, 0, N - 1.001)
    r = fr.astype(np.int64); c = fc.astype(np.int64); u = fr - r; v = fc - c
    return (a[r, c] * (1 - u) * (1 - v) + a[r, c + 1] * (1 - u) * v + a[r + 1, c] * u * (1 - v) + a[r + 1, c + 1] * u * v)


class GroundModel:
    def __init__(self):
        self.lidar = LidarTiles()
        self.terr = Terrarium()
        self.has_deck = len(self.lidar.status) > 0

    def describe(self):
        return f'lidar tiles: {len(self.lidar.status)}, fallback terrarium z15'

    def _per_tile(self, x, z, fn):
        """Apply fn(i, j, rows, cols, idx) for points grouped by L7 tile with LiDAR; returns mask of handled points."""
        ti, tj = tile_of(x, z, 7)
        done = np.zeros(len(x), bool)
        keys = ti * 100000 + tj
        for kk in np.unique(keys):
            i, j = int(kk // 100000), int(kk % 100000)
            if not self.lidar.has(i, j): continue
            idx = np.nonzero(keys == kk)[0]
            x0, z0 = tile_origin(i, j, 7)
            fr = (z[idx] - z0) / CELL - 0.5; fc = (x[idx] - x0) / CELL - 0.5
            if fn(i, j, fr, fc, idx): done[idx] = True
        return done

    def ground(self, c):
        c = np.asarray(c, np.float64)
        x, z = c[:, 0], c[:, 1]
        out = np.full(len(x), np.nan)
        def f(i, j, fr, fc, idx):
            h = self.lidar.heights(i, j, 'dtm')
            if h is None: return False
            out[idx] = _bilinear(h, fr, fc); return True
        done = self._per_tile(x, z, f)
        if (~done).any(): out[~done] = self.terr.sample(x[~done], z[~done])
        return out

    def deck(self, c, half_width=3.0):
        """Deck surface along a bridge centreline from the LiDAR DSM (robust low percentile across the deck); NaN where
        no LiDAR or where the surface is not clearly elevated."""
        c = np.asarray(c, np.float64)
        n = len(c)
        d = np.gradient(c, axis=0) if n > 1 else np.array([[1.0, 0.0]])
        d /= np.maximum(np.hypot(d[:, 0], d[:, 1]), 1e-9)[:, None]
        nrm = np.column_stack([-d[:, 1], d[:, 0]])
        offs = np.linspace(-half_width, half_width, 5)
        P = np.concatenate([c + nrm * o for o in offs])
        vals = np.full(len(P), np.nan); gv = np.full(len(P), np.nan); cl = np.zeros(len(P), np.uint8)
        def f(i, j, fr, fc, idx):
            h = self.lidar.heights(i, j, 'dsm'); g = self.lidar.heights(i, j, 'dtm'); k = self.lidar.get(i, j, 'cls')
            if h is None: return False
            r = np.clip(np.round(fr).astype(np.int64), 0, N - 1); cc = np.clip(np.round(fc).astype(np.int64), 0, N - 1)
            vals[idx] = h[r, cc]; gv[idx] = g[r, cc]; cl[idx] = k[r, cc]; return True
        self._per_tile(P[:, 0], P[:, 1], f)
        V = vals.reshape(len(offs), n); Gv = gv.reshape(len(offs), n); Cl = cl.reshape(len(offs), n)
        ok = (Cl == 17) | (V - Gv > 2.0)
        V = np.where(ok, V, np.nan)
        with np.errstate(all='ignore'):
            y = np.nanpercentile(V, 30, axis=0)
        # remove towers/portals and other spikes (deck profiles are smooth): cap at the running median (~130 m) + 1 m
        if n >= 5:
            w = min(11, n if n % 2 else n - 1)
            pad = np.pad(y, w // 2, mode='edge')
            win = np.stack([pad[k:k + n] for k in range(w)])
            with np.errstate(all='ignore'):
                ref = np.nanmedian(win, axis=0)
            y = np.where(np.isfinite(ref) & (y > ref + 1.0), ref + 1.0, y)
        # smooth along the line (running median of 5)
        if n >= 5:
            pad = np.pad(y, 2, mode='edge')
            win = np.stack([pad[k:k + n] for k in range(5)])
            with np.errstate(all='ignore'):
                y = np.nanmedian(win, axis=0)
        return y

    def surface(self, c):
        """LiDAR DSM (nearest cell) at points; NaN where no LiDAR tile."""
        c = np.asarray(c, np.float64)
        out = np.full(len(c), np.nan)
        def f(i, j, fr, fc, idx):
            h = self.lidar.heights(i, j, 'dsm')
            if h is None: return False
            out[idx] = h[np.clip(np.round(fr).astype(np.int64), 0, N - 1), np.clip(np.round(fc).astype(np.int64), 0, N - 1)]; return True
        self._per_tile(c[:, 0], c[:, 1], f)
        return out
