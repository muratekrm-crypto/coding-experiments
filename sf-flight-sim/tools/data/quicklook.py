"""Verification quick-looks: vector data drawn over the imagery at a few places (shots/data-qa-*.png).

  python3 tools/data/quicklook.py [coast] [roads] [buildings]

Each crop is taken from imagery-hi.jpg (10 m/px) or imagery-base.jpg (20 m/px), upscaled x3 with
nearest-neighbour so single pixels are visible, and overlaid with:
  coast      Overture coastline (land polygon outlines) + inland water outlines   (cyan)
  roads      roads.bin polylines (motorway red, trunk/primary orange, others yellow)
  buildings  buildings.bin footprints (magenta outlines)
Misalignment should be <= 1 imagery pixel.
"""
from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import PUBLIC_DATA, SHOTS, Grid, to_local  # noqa: E402

PLACES = {
    'downtown': (37.7915, -122.3990, 'hi'),
    'sfo': (37.6150, -122.3800, 'hi'),
    'goldengate': (37.8110, -122.4770, 'hi'),
    'treasure': (37.8190, -122.3700, 'hi'),
    'ggpark': (37.7700, -122.4700, 'hi'),
    'oakland': (37.7990, -122.2750, 'base'),
}
SCALE = 3
HALF = 90  # imagery pixels either side of the centre


def load_imagery(which):
    from PIL import Image
    meta = json.loads((PUBLIC_DATA / 'imagery.json').read_text())[ 'images'][which]
    img = Image.open(PUBLIC_DATA / meta['file']).convert('RGB')
    return img, Grid(meta['bounds'], meta['width'], meta['height'])


def crop(place):
    from PIL import Image
    lat, lon, which = PLACES[place]
    img, g = load_imagery(which)
    x, z = to_local(lat, lon)
    c, r = g.to_pixel(x, z)
    c0, r0 = int(c) - HALF, int(r) - HALF
    im = img.crop((c0, r0, c0 + 2 * HALF, r0 + 2 * HALF)).resize((2 * HALF * SCALE, 2 * HALF * SCALE), Image.NEAREST)

    def to_px(xs, zs):
        cc, rr = g.to_pixel(np.asarray(xs), np.asarray(zs))
        return (cc - c0) * SCALE, (rr - r0) * SCALE
    return im, to_px, (g.bounds['minX'] + c0 * g.px, g.bounds['minZ'] + r0 * g.pz,
                       g.bounds['minX'] + (c0 + 2 * HALF) * g.px, g.bounds['minZ'] + (r0 + 2 * HALF) * g.pz)


def coast_lines(box):
    """Outlines of Overture land polygons + inland water, clipped to box (local meters)."""
    import shapely
    from landcover import overture_layers
    layers = overture_layers()
    clip = shapely.box(*box)
    out = []
    for key in ('land', 'inland'):
        for g in layers[key]:
            if g is None or not g.intersects(clip):
                continue
            b = shapely.intersection(g.boundary, clip.buffer(50))
            for part in getattr(b, 'geoms', [b]):
                if part.geom_type == 'LineString' and not part.is_empty:
                    out.append(np.asarray(part.coords))
    return out


def roads_lines(box):
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from roads import read_roads_bin
    r = read_roads_bin(PUBLIC_DATA / 'roads.bin')
    out = []
    for i in range(r['count']):
        s, n = r['start'][i], r['length'][i]
        xs, zs = r['xs'][s:s + n], r['zs'][s:s + n]
        if xs.max() < box[0] or xs.min() > box[2] or zs.max() < box[1] or zs.min() > box[3]:
            continue
        out.append((np.column_stack([xs, zs]), int(r['cls'][i]), int(r['oneway'][i])))
    return out


def building_rings(box):
    from buildings import read_buildings_bin
    b = read_buildings_bin(PUBLIC_DATA / 'buildings.bin')
    out = []
    sel = np.nonzero((b['cx'] > box[0] - 300) & (b['cx'] < box[2] + 300) & (b['cz'] > box[1] - 300) & (b['cz'] < box[3] + 300))[0]
    for i in sel:
        s, n = b['start'][i], b['length'][i]
        out.append(np.column_stack([b['xs'][s:s + n], b['zs'][s:s + n]]))
    return out


def main(layers):
    from PIL import Image, ImageDraw
    tiles = []
    for place in PLACES:
        im, to_px, box = crop(place)
        d = ImageDraw.Draw(im)
        if 'buildings' in layers:
            for ring in building_rings(box):
                px, pz = to_px(ring[:, 0], ring[:, 1])
                pts = list(zip(px.tolist(), pz.tolist()))
                d.line(pts + [pts[0]], fill=(255, 0, 255), width=1)
        if 'roads' in layers:
            colors = {0: (255, 40, 40), 1: (255, 140, 0), 2: (255, 140, 0), 3: (255, 230, 0), 4: (255, 230, 0)}
            for line, cls, oneway in roads_lines(box):
                px, pz = to_px(line[:, 0], line[:, 1])
                col = colors.get(cls, (255, 255, 160))
                d.line(list(zip(px.tolist(), pz.tolist())), fill=col, width=1)
                if oneway:  # arrowhead every ~40 px along the polyline, pointing in the traffic direction
                    seg = np.hypot(np.diff(px), np.diff(pz))
                    cum = np.concatenate([[0], np.cumsum(seg)])
                    for t in np.arange(20, cum[-1], 40):
                        k = min(np.searchsorted(cum, t) - 1, len(seg) - 1)
                        if k < 0 or seg[k] < 1e-6:
                            continue
                        f = (t - cum[k]) / seg[k]
                        x, y = px[k] + f * (px[k + 1] - px[k]), pz[k] + f * (pz[k + 1] - pz[k])
                        ux, uy = (px[k + 1] - px[k]) / seg[k], (pz[k + 1] - pz[k]) / seg[k]
                        d.polygon([(x + 5 * ux, y + 5 * uy), (x - 3 * ux + 3 * uy, y - 3 * uy - 3 * ux),
                                   (x - 3 * ux - 3 * uy, y - 3 * uy + 3 * ux)], fill=(0, 255, 120))
        if 'coast' in layers:
            for line in coast_lines(box):
                px, pz = to_px(line[:, 0], line[:, 1])
                d.line(list(zip(px.tolist(), pz.tolist())), fill=(0, 255, 255), width=1)
        d.text((6, 4), place, fill=(255, 255, 0))
        tiles.append(im)
    size = tiles[0].size[0]
    sheet = Image.new('RGB', (size * 3, size * 2))
    for i, t in enumerate(tiles):
        sheet.paste(t, ((i % 3) * size, (i // 3) * size))
    out = SHOTS / f'data-qa-{"-".join(layers)}.png'
    sheet.save(out)
    print('wrote', out)


if __name__ == '__main__':
    main(sys.argv[1:] or ['coast'])
