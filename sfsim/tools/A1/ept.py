"""USGS 3DEP EPT access: bbox-limited hierarchy walk, node bboxes, keep-alive parallel fetch."""
import json, os, math, threading, time
import numpy as np, requests
from common import WORK, lonlat_to_merc, local_to_lonlat

BASE = 'https://s3-us-west-2.amazonaws.com/usgs-lidar-public'
_tl = threading.local()

def session():
    s = getattr(_tl, 's', None)
    if s is None:
        s = _tl.s = requests.Session()
    return s

def get(url, tries=6):
    for k in range(tries):
        try:
            r = session().get(url, timeout=120)
            if r.status_code == 404: return None
            r.raise_for_status()
            return r.content
        except Exception as e:
            if k == tries - 1: raise
            time.sleep(1.5 * (k + 1))

class EPT:
    def __init__(self, name):
        self.name = name
        self.meta = json.loads(get(f'{BASE}/{name}/ept.json'))
        b = self.meta['bounds']
        self.b = b
        self.W = b[3] - b[0]
        self.hier = {}

    def node_bbox(self, key):
        d, X, Y, Z = map(int, key.split('-'))
        w = self.W / (1 << d)
        return (self.b[0] + X * w, self.b[1] + Y * w, self.b[0] + (X + 1) * w, self.b[1] + (Y + 1) * w)

    def load_hierarchy(self, bbox, cache=None):
        """bbox = merc (x0,y0,x1,y1). Fetch sub-hierarchies intersecting bbox only."""
        cache = cache or f'{WORK}/ept/{self.name}_hier.json'
        os.makedirs(os.path.dirname(cache), exist_ok=True)
        if os.path.exists(cache):
            self.hier = json.load(open(cache)); return self.hier
        import concurrent.futures as cf
        todo = ['0-0-0-0']; hier = {}
        def inter(k):
            a = self.node_bbox(k)
            return not (a[2] < bbox[0] or a[0] > bbox[2] or a[3] < bbox[1] or a[1] > bbox[3])
        with cf.ThreadPoolExecutor(32) as ex:
            while todo:
                res = list(ex.map(lambda k: (k, json.loads(get(f'{BASE}/{self.name}/ept-hierarchy/{k}.json'))), todo))
                todo = []
                for k0, h in res:
                    for k, v in h.items():
                        if v == -1:
                            if inter(k): todo.append(k)
                        elif inter(k):
                            hier[k] = v
        json.dump(hier, open(cache, 'w'))
        self.hier = hier
        return hier

    def nodes_in(self, bbox, maxdepth):
        out = []
        for k, v in self.hier.items():
            if v <= 0: continue
            d = int(k[:k.index('-')])
            if d > maxdepth: continue
            a = self.node_bbox(k)
            if a[2] < bbox[0] or a[0] > bbox[2] or a[3] < bbox[1] or a[1] > bbox[3]: continue
            out.append(k)
        return out

    def fetch(self, key):
        return get(f'{BASE}/{self.name}/ept-data/{key}.laz')

def local_rect_to_merc(x0, z0, x1, z1):
    lon0, lat1 = local_to_lonlat(x0, z0); lon1, lat0 = local_to_lonlat(x1, z1)
    X0, Y0 = lonlat_to_merc(lon0, lat0); X1, Y1 = lonlat_to_merc(lon1, lat1)
    return (float(X0), float(Y0), float(X1), float(Y1))
