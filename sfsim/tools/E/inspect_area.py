"""Debug plot of Overture features in a lon/lat bbox (PNG, local metres, north up).
usage: python3 tools/E/inspect_area.py lon0 lat0 lon1 lat1 out.png [px_per_m]"""
import sys, os
import numpy as np, pyarrow.parquet as pq, pyarrow.compute as pc
from shapely import wkb
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(__file__))
from common import ll2xz, A2_OVERTURE

def load(name, bbox, cols):
    t = pq.read_table(f'{A2_OVERTURE}/{name}.parquet', columns=cols + ['geometry', 'bbox'])
    b = t.column('bbox')
    m = pc.and_(pc.and_(pc.less_equal(pc.struct_field(b, 'xmin'), bbox[2]), pc.greater_equal(pc.struct_field(b, 'xmax'), bbox[0])),
                pc.and_(pc.less_equal(pc.struct_field(b, 'ymin'), bbox[3]), pc.greater_equal(pc.struct_field(b, 'ymax'), bbox[1])))
    return t.filter(m).to_pylist()

def geoms(g):
    if g.geom_type in ('Polygon', 'LineString', 'Point'): return [g]
    return list(g.geoms)

if __name__ == '__main__':
    lon0, lat0, lon1, lat1 = map(float, sys.argv[1:5]); out = sys.argv[5]
    bbox = (lon0, lat0, lon1, lat1)
    x0, z1 = ll2xz(lon0, lat0); x1, z0 = ll2xz(lon1, lat1)
    W = 1400; s = W / (x1 - x0); H = int((z1 - z0) * s)
    im = Image.new('RGB', (W, H), (250, 250, 250)); d = ImageDraw.Draw(im)
    P = lambda lon, lat: ((ll2xz(lon, lat)[0] - x0) * s, (ll2xz(lon, lat)[1] - z0) * s)
    def draw(g, fill=None, outline=(0, 0, 0), width=1):
        for gg in geoms(g):
            if gg.geom_type == 'Polygon':
                d.polygon([P(*c) for c in gg.exterior.coords], fill=fill, outline=outline)
            elif gg.geom_type == 'LineString':
                d.line([P(*c) for c in gg.coords], fill=outline, width=width)
            else:
                x, y = P(gg.x, gg.y); d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=outline)
    for r in load('infrastructure', bbox, ['class', 'subtype']):
        c = r['class']; g = wkb.loads(r['geometry'])
        if c == 'bridge': draw(g, None, (0, 160, 0))
        elif c == 'bridge_support': draw(g, (200, 0, 200), (200, 0, 200))
        elif c == 'pier': draw(g, (150, 220, 255), (0, 120, 200))
    for r in load('building', bbox, ['height']):
        draw(wkb.loads(r['geometry']), (200, 200, 200), (90, 90, 90))
    for r in load('building_part', bbox, ['height']):
        draw(wkb.loads(r['geometry']), None, (230, 120, 0))
    for r in load('segment', bbox, ['class', 'road_flags', 'subtype']):
        if r['subtype'] != 'road': continue
        br = any('is_bridge' in (f.get('values') or []) for f in (r['road_flags'] or []))
        col = (220, 0, 0) if br else ((0, 0, 220) if r['class'] in ('motorway', 'trunk', 'primary') else (150, 150, 255))
        draw(wkb.loads(r['geometry']), None, col, 2 if br else 1)
    # 100 m grid ticks
    for gx in range(int(x0 // 500 * 500), int(x1), 500): d.line([((gx - x0) * s, 0), ((gx - x0) * s, 8)], fill=(0, 0, 0))
    d.text((5, H - 15), f'x {x0:.0f}..{x1:.0f}  z {z0:.0f}..{z1:.0f}  {1/s:.2f} m/px', fill=(0, 0, 0))
    im.save(out); print(out, W, H)
