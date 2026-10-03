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
import struct

import numpy as np
import shapely
from PIL import Image, ImageDraw

from common import PUBLIC, SHOTS, Grid, to_local
import overture

AREAS = {  # name: (lat, lon, half-size m, scale)
    'sf-downtown': (37.7905, -122.3990, 900, 3),
    'sfo': (37.6170, -122.3830, 2600, 1),
    'golden-gate': (37.8110, -122.4770, 1500, 2),
    'treasure-island': (37.8200, -122.3700, 1400, 2),
    'sf-sunset': (37.7600, -122.4950, 700, 4),
}


def read_varints(buf, pos, n):
    out = np.empty(n, np.int64)
    for k in range(n):
        v = s = 0
        while True:
            b = buf[pos]
            pos += 1
            v |= (b & 0x7F) << s
            s += 7
            if b < 0x80:
                break
        out[k] = v
    return out, pos


def unzig(u):
    return np.where(u & 1, -((u + 1) >> 1), u >> 1)


def decode_buildings(path):
    buf = open(path, 'rb').read()
    _, ver, count, nv, q, hs, _nn = struct.unpack_from('<4sIIIffI', buf, 0)
    offs = struct.unpack_from('<8I', buf, 28)
    lens, _ = read_varints(buf, offs[5], count)
    d, _ = read_varints(buf, offs[6], int(lens.sum()) * 2)
    d = unzig(d).reshape(-1, 2)
    starts = np.cumsum(lens) - lens
    firsts = np.cumsum(d[starts], 0)
    rings = []
    for i in range(count):
        s = starts[i]
        r = np.cumsum(d[s:s + lens[i]], 0)
        r = r - r[0] + firsts[i]
        rings.append(r * q)
    return rings


def decode_roads(path):
    buf = open(path, 'rb').read()
    _, ver, count, nv, q = struct.unpack_from('<4sIIIf', buf, 0)
    offs = struct.unpack_from('<8I', buf, 20)
    cls = np.frombuffer(buf, np.uint8, count, offs[0])
    lens, _ = read_varints(buf, offs[4], count)
    d, _ = read_varints(buf, offs[5], int(lens.sum()) * 2)
    d = unzig(d).reshape(-1, 2)
    starts = np.cumsum(lens) - lens
    firsts = np.cumsum(d[starts], 0)
    lines = []
    for i in range(count):
        s = starts[i]
        r = np.cumsum(d[s:s + lens[i]], 0)
        r = r - r[0] + firsts[i]
        lines.append(r * q)
    return lines, cls


def main():
    os.makedirs(SHOTS, exist_ok=True)
    meta = json.load(open(os.path.join(PUBLIC, 'imagery.json')))['hi']
    b = meta['bounds']
    grid = Grid(b['minX'], b['maxX'], b['minZ'], b['maxZ'], meta['width'], meta['height'])
    img = np.asarray(Image.open(os.path.join(PUBLIC, meta['file'])).convert('RGB'))
    lc = np.asarray(Image.open(os.path.join(PUBLIC, 'landcover-hi.png')))
    lcm = json.load(open(os.path.join(PUBLIC, 'landcover-hi.json')))
    assert lcm['width'] == grid.width and lcm['height'] == grid.height
    rings = decode_buildings(os.path.join(PUBLIC, 'buildings.bin')) if os.path.exists(os.path.join(PUBLIC, 'buildings.bin')) else []
    roads, rcls = decode_roads(os.path.join(PUBLIC, 'roads.bin')) if os.path.exists(os.path.join(PUBLIC, 'roads.bin')) else ([], [])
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


if __name__ == '__main__':
    main()
