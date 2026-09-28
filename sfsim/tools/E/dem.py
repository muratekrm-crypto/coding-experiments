"""Terrain heights for E's pipeline: A1's height tile pyramid (data/tiles.json + data/terrain/*.pak, decoded with
tools/A1/hcodec.py) = exactly what the runtime terrain uses. sample_xz([(x, z), ...]) -> metres MSL (bilinear on
the finest level at each point)."""
import sys, os, json
import numpy as np
sys.path.insert(0, os.path.dirname(__file__))
sys.path.append(os.path.join(os.path.dirname(__file__), '..', 'A1'))
from common import REPO, xz2ll
import hcodec
_T = None; _cache = {}
def _index():
    global _T
    if _T is None:
        t = json.load(open(f'{REPO}/data/tiles.json'))
        _T = {'root': t['root'], 'packs': t['packs'], 'h': {(r[1], r[2], r[3]): r for r in t['tiles'] if r[0] == 0}}
    return _T
def _blob(r):
    pk = _index()['packs'][r[4]]['file']
    with open(f'{REPO}/{pk}', 'rb') as f: f.seek(r[5]); return f.read(r[6])
def tile(L, i, j):
    key = (L, i, j)
    if key in _cache: return _cache[key]
    r = _index()['h'].get(key)
    if r is None: return None
    if L == 0: u = hcodec.decode(_blob(r))
    else:
        par = tile(L - 1, i >> 1, j >> 1)
        if par is None: return None
        u = hcodec.decode2(_blob(r), par, i & 1, j & 1)
    u = np.asarray(u).reshape(129, 129); _cache[key] = u
    return u
def sample_xz(pts):
    T = _index(); x0, z0, size = T['root']['x0'], T['root']['z0'], T['root']['size']
    out = np.full(len(pts), np.nan)
    for n, (x, z) in enumerate(pts):
        for L in range(8, -1, -1):
            S = size / 2 ** L; i, j = int((x - x0) // S), int((z - z0) // S)
            if (L, i, j) not in T['h']: continue
            u = tile(L, i, j)
            if u is None: continue
            fx = (x - x0 - i * S) / S * 128; fz = (z - z0 - j * S) / S * 128
            a, b = min(127, int(fx)), min(127, int(fz)); s, t = fx - a, fz - b
            v = (u[b, a] * (1 - s) + u[b, a + 1] * s) * (1 - t) + (u[b + 1, a] * (1 - s) + u[b + 1, a + 1] * s) * t
            out[n] = -300 + 0.025 * float(v); break
    return out
def sample_ll(pts):
    from common import ll2xz
    return sample_xz([ll2xz(lo, la) for lo, la in pts])
if __name__ == '__main__':
    a = list(map(float, sys.argv[1:])); print(sample_xz([(a[i], a[i + 1]) for i in range(0, len(a), 2)]))
