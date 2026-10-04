"""Quick-look overlays to verify alignment of every data product (written to shots/).

  python3 tools/data/quicklook.py

For each area: the 10 m imagery (hi), with
  cyan     = Overture coastline (land polygons, vector)
  blue     = landcover-hi water 50 % edge (raster)
  yellow   = buildings.bin outlines (decoded from the shipped file)
  white/orange/red = roads.bin polylines (residential / arterial / motorway)
Everything goes through the shipped files + common.Grid, so misalignment shows up as offsets.
"""
from __future__ import annotations

import json
import os

import numpy as np
import shapely
from PIL import Image, ImageDraw

from common import PUBLIC, SHOTS, Grid, to_local
import decode
import overture

AREAS = {  # name: (lat, lon, half-size m, scale)
    'sf-downtown': (37.7905, -122.3990, 900, 3),
    'sfo': (37.6170, -122.3830, 2600, 1),
    'golden-gate': (37.8110, -122.4770, 1500, 2),
    'treasure-island': (37.8200, -122.3700, 1400, 2),
    'sf-sunset': (37.7600, -122.4950, 700, 4),
}


def main():
    os.makedirs(SHOTS, exist_ok=True)
    meta = json.load(open(os.path.join(PUBLIC, 'imagery.json')))['hi']
    b = meta['bounds']
    grid = Grid(b['minX'], b['maxX'], b['minZ'], b['maxZ'], meta['width'], meta['height'])
    img = np.asarray(Image.open(os.path.join(PUBLIC, meta['file'])).convert('RGB'))
    lc = np.asarray(Image.open(os.path.join(PUBLIC, 'landcover-hi.png')))
    lcm = json.load(open(os.path.join(PUBLIC, 'landcover-hi.json')))
    assert lcm['width'] == grid.width and lcm['height'] == grid.height
    rings, roads, rcls = [], [], []
    if os.path.exists(os.path.join(PUBLIC, 'buildings.bin')):
        b = decode.buildings(os.path.join(PUBLIC, 'buildings.bin'))
        rings = [b['xy'][s:s + n] for s, n in zip(b['start'], b['length'])]
    if os.path.exists(os.path.join(PUBLIC, 'roads.bin')):
        r = decode.roads(os.path.join(PUBLIC, 'roads.bin'))
        roads = [r['xy'][s:s + n] for s, n in zip(r['start'], r['length'])]
        rcls = r['cls']
    land = overture.load('base', 'land', ['id', 'geometry', 'class'])
    lg = overture.geoms(land)
    lcls = np.array(land['class'].to_pylist(), dtype=object)
    coast = [shapely.transform(x, lambda xy: np.stack(to_local(xy[:, 1], xy[:, 0]), -1))
             for x in lg[np.isin(lcls, ['land', 'island', 'islet']) & np.isin(shapely.get_type_id(lg), (3, 6))]]
    bc = np.array([r.mean(0) for r in rings]) if rings else np.zeros((0, 2))
    rc = np.array([r.mean(0) for r in roads]) if roads else np.zeros((0, 2))

    for name, (lat, lon, half, scale) in AREAS.items():
        x0, z0 = to_local(lat, lon)
        c0, r0 = grid.to_pixel(x0 - half, z0 - half)
        c1, r1 = grid.to_pixel(x0 + half, z0 + half)
        c0, r0, c1, r1 = int(c0), int(r0), int(np.ceil(c1)), int(np.ceil(r1))
        crop = Image.fromarray(img[r0:r1, c0:c1]).resize(((c1 - c0) * scale, (r1 - r0) * scale), Image.NEAREST)
        dr = ImageDraw.Draw(crop)

        def P(xy):
            cc, rr = grid.to_pixel(xy[:, 0], xy[:, 1])
            return list(zip(((cc - c0) * scale).tolist(), ((rr - r0) * scale).tolist()))

        # landcover water edge (raster): mark texels whose water fraction straddles 0.5 with a neighbour
        wm = lc[r0:r1, c0:c1, 0] >= 128
        edge = (wm != np.roll(wm, 1, 0)) | (wm != np.roll(wm, 1, 1))
        for rr, cc in zip(*np.nonzero(edge)):
            dr.point(((cc + 0.5) * scale, (rr + 0.5) * scale), fill=(40, 90, 255))
        box = shapely.box(x0 - half, z0 - half, x0 + half, z0 + half)
        for poly in coast:
            sub = shapely.intersection(poly, box.buffer(50))
            for p in getattr(sub, 'geoms', [sub]):
                if p.is_empty or p.geom_type != 'Polygon':
                    continue
                dr.line(P(np.asarray(p.exterior.coords)), fill=(0, 255, 255), width=1)
        sel = np.nonzero((np.abs(bc[:, 0] - x0) < half + 100) & (np.abs(bc[:, 1] - z0) < half + 100))[0]
        for i in sel:
            r = rings[i]
            dr.line(P(np.vstack([r, r[:1]])), fill=(255, 230, 0), width=1)
        sel = np.nonzero((np.abs(rc[:, 0] - x0) < half + 2000) & (np.abs(rc[:, 1] - z0) < half + 2000))[0]
        for i in sel:
            col = (255, 60, 60) if rcls[i] <= 1 else (255, 160, 40) if rcls[i] <= 4 else (255, 255, 255)
            dr.line(P(roads[i]), fill=col, width=1)
        out = os.path.join(SHOTS, f'data-{name}.png')
        crop.save(out)
        print('wrote', out, crop.size)




ALIGN_AREAS = {  # coastal windows (lat, lon, half-size m) for the imagery <-> coastline offset check
    # (windows with bright surf, bridge decks or tall cliffs with shadows - Ocean Beach, the Golden
    # Gate - defeat the dark-water classifier and are checked visually in the overlays instead)
    'SFO runways': (37.6150, -122.3650, 1500),
    'Treasure Island': (37.8230, -122.3700, 1200),
    'Alcatraz': (37.8267, -122.4230, 600),
    'Hunters Point': (37.7250, -122.3600, 1200),
    'Coyote Point': (37.5900, -122.3200, 1200),
    'Oakland airport': (37.7150, -122.2300, 2000),
    'Alameda': (37.7800, -122.3000, 1500),
}


def alignment(max_shift=3):
    """Best (dx, dz) pixel shift between the RAW 10 m composite (before any water clean-up) and the
    land-cover water mask, by agreement of a dark-water classification in a band along the shore.
    Returns {area: (dx, dz, agreement at best, agreement at 0)}; |dx|, |dz| <= 1 means aligned."""
    from common import CACHE, HI, WORLD
    from scipy.ndimage import binary_dilation
    out = {}
    for key, box, px in (('hi', HI, 10), ('base', WORLD, 20)):
        lin = np.load(os.path.join(CACHE, f'v3_imagery_{key}_lin_f16.npy')).astype(np.float32)
        name = 'landcover-hi' if key == 'hi' else 'landcover'
        lc = np.asarray(Image.open(os.path.join(PUBLIC, name + '.png')))[..., 0] >= 128
        grid = Grid.over(box, px)
        lum = lin.mean(-1)
        for area, (lat, lon, half) in ALIGN_AREAS.items():
            x0, z0 = to_local(lat, lon)
            c0, r0 = grid.to_pixel(x0 - half, z0 - half)
            c1, r1 = grid.to_pixel(x0 + half, z0 + half)
            c0, r0, c1, r1 = int(c0), int(r0), int(c1), int(r1)
            if c0 < max_shift or r0 < max_shift or c1 > grid.width - max_shift or r1 > grid.height - max_shift:
                continue
            m = lc[r0:r1, c0:c1]
            band = binary_dilation(m ^ binary_dilation(m), iterations=4)  # pixels near the shore
            best = None
            for dz in range(-max_shift, max_shift + 1):
                for dx in range(-max_shift, max_shift + 1):
                    L = lum[r0 + dz:r1 + dz, c0 + dx:c1 + dx]
                    t = np.median(L[m]) * 0.5 + np.median(L[~m]) * 0.5 if m.any() and (~m).any() else 0.05
                    agree = ((L < t) == m)[band].mean()
                    if dx == 0 and dz == 0:
                        a0 = agree
                    if best is None or agree > best[2]:
                        best = (dx, dz, agree)
            out[f'{area} ({key})'] = (best[0], best[1], round(float(best[2]), 3), round(float(a0), 3))
    return out


def print_alignment():
    for k, v in alignment().items():
        print(f'{k:28s} best shift dx={v[0]:+d} dz={v[1]:+d} px  agreement {v[2]:.3f} (at 0: {v[3]:.3f})')


if __name__ == '__main__':
    main()
    print_alignment()
