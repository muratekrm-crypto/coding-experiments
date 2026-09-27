"""Quick-look renders of the published data files (decodes the .bin files themselves, not the cache).

    python3 tools/data/quicklook.py      -> shots/data-overview.png, shots/data-sf.png, shots/data-sfo.png
"""
from __future__ import annotations

import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
import overture as ov  # noqa: E402


def _uvarints(buf: bytes, pos: int, n: int):
    out = np.empty(n, np.int64)
    for i in range(n):
        v = shift = 0
        while True:
            b = buf[pos]
            pos += 1
            v |= (b & 0x7F) << shift
            shift += 7
            if not b & 0x80:
                break
        out[i] = v
    return out, pos


def _decode_all_varints(buf: bytes, pos: int):
    """Vectorised decode of all remaining LEB128 varints in buf[pos:]."""
    a = np.frombuffer(buf, np.uint8, offset=pos)
    ends = np.where(a < 0x80)[0]
    starts = np.concatenate([[0], ends[:-1] + 1])
    vals = np.zeros(len(ends), np.int64)
    maxlen = int((ends - starts).max()) + 1 if len(ends) else 0
    for k in range(maxlen):
        idx = starts + k
        m = idx <= ends
        vals[m] |= (a[idx[m]].astype(np.int64) & 0x7F) << (7 * k)
    return vals


def read_buildings(path):
    buf = Path(path).read_bytes()
    magic, ver, flags, count, total, quant, ox, oz, plen, nlen, _ = struct.unpack_from("<4sHHIIfffIII", buf, 0)
    assert magic == b"SFBL" and flags == 0
    p = 40
    h = np.frombuffer(buf, "<u2", count, p) / 10.0
    p += 2 * count
    mh = np.frombuffer(buf, "<u2", count, p) / 10.0
    p += 2 * count
    kind = np.frombuffer(buf, np.uint8, count, p)
    p += count
    lengths, p = _uvarints(buf, p, count)
    v = _decode_all_varints(buf[: 40 + plen], p)
    d = np.where(v & 1, -((v + 1) >> 1), v >> 1).reshape(-1, 2)
    starts = np.concatenate([[0], np.cumsum(lengths)[:-1]])
    # rebuild absolute coords: first vertex relative to previous first vertex
    firsts = np.cumsum(d[starts], axis=0)
    d2 = d.copy()
    d2[starts] = 0
    rel = np.cumsum(d2, axis=0)
    seg_base = np.repeat(rel[starts], lengths, axis=0)
    q = rel - seg_base + np.repeat(firsts, lengths, axis=0)
    xy = q * quant + np.array([ox, oz])
    return dict(count=count, height=h, minHeight=mh, kind=kind, length=lengths, start=starts, xy=xy)


def read_roads(path):
    buf = Path(path).read_bytes()
    magic, ver, flags, count, total, quant, ox, oz, plen, nlen, _ = struct.unpack_from("<4sHHIIfffIII", buf, 0)
    assert magic == b"SFRD" and flags == 0
    p = 40
    cls = np.frombuffer(buf, np.uint8, count, p)
    fl = np.frombuffer(buf, np.uint8, count, p + count)
    p += 3 * count
    _, p = _uvarints(buf, p, count)
    lengths, p = _uvarints(buf, p, count)
    v = _decode_all_varints(buf[: 40 + plen], p)
    d = np.where(v & 1, -((v + 1) >> 1), v >> 1).reshape(-1, 2)
    starts = np.concatenate([[0], np.cumsum(lengths)[:-1]])
    firsts = np.cumsum(d[starts], axis=0)
    d2 = d.copy()
    d2[starts] = 0
    rel = np.cumsum(d2, axis=0)
    q = rel - np.repeat(rel[starts], lengths, axis=0) + np.repeat(firsts, lengths, axis=0)
    return dict(count=count, cls=cls, flags=fl, length=lengths, start=starts, xy=q * quant + np.array([ox, oz]))


def height_color(h):
    t = np.clip(np.log1p(h / 4.0) / np.log1p(330 / 4.0), 0, 1)
    stops = np.array([[235, 225, 200], [250, 190, 80], [235, 90, 40], [160, 20, 90], [60, 0, 90]], float)
    x = t * (len(stops) - 1)
    i = np.minimum(x.astype(int), len(stops) - 2)
    f = (x - i)[:, None]
    return (stops[i] * (1 - f) + stops[i + 1] * f).astype(int)


def landcover_rgb(a):
    a = a.astype(np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    col = np.ones(r.shape + (3,), np.float32) * np.array([0.80, 0.76, 0.66])

    def mix(c, t, w):
        return c * (1 - w[..., None]) + np.array(t)[None, None, :] * w[..., None]

    col = mix(col, [0.62, 0.62, 0.64], b)
    col = mix(col, [0.35, 0.58, 0.30], g)
    col = mix(col, [0.16, 0.30, 0.52], r)
    return (col * 255).astype(np.uint8)


def render(view, size, out, bld, roads, lc, lcmeta, road_w=1):
    """view = (minX, minZ, maxX, maxZ) local metres; size = output width px."""
    x0, z0, x1, z1 = view
    W = size
    H = int(round(W * (z1 - z0) / (x1 - x0)))
    s = W / (x1 - x0)
    # landcover background (nearest crop + resize)
    B = lcmeta["bounds"]
    lw, lh = lcmeta["width"], lcmeta["height"]
    c0 = (x0 - B["minX"]) / (B["maxX"] - B["minX"]) * lw
    c1 = (x1 - B["minX"]) / (B["maxX"] - B["minX"]) * lw
    r0 = (z0 - B["minZ"]) / (B["maxZ"] - B["minZ"]) * lh
    r1 = (z1 - B["minZ"]) / (B["maxZ"] - B["minZ"]) * lh
    bg = Image.fromarray(landcover_rgb(lc)).transform((W, H), Image.EXTENT, (c0, r0, c1, r1), Image.BILINEAR)
    img = bg.convert("RGB")
    dr = ImageDraw.Draw(img)
    rc = [(230, 90, 60), (230, 130, 60), (250, 220, 120), (255, 255, 255), (235, 235, 235), (215, 215, 215)]
    for i in np.argsort(-roads["cls"], kind="stable"):
        st, n = roads["start"][i], roads["length"][i]
        c = roads["xy"][st : st + n]
        if c[:, 0].max() < x0 or c[:, 0].min() > x1 or c[:, 1].max() < z0 or c[:, 1].min() > z1:
            continue
        pts = ((c - [x0, z0]) * s).ravel().tolist()
        color = (60, 200, 255) if roads["flags"][i] & 1 else rc[roads["cls"][i]]
        w = road_w + (1 if roads["cls"][i] <= 1 else 0) if road_w else 1
        dr.line(pts, fill=color, width=w)
    cols = height_color(bld["height"])
    order = np.argsort(bld["height"])
    xy = bld["xy"]
    for i in order:
        st, n = bld["start"][i], bld["length"][i]
        c = xy[st : st + n]
        if c[0, 0] < x0 - 500 or c[0, 0] > x1 + 500 or c[0, 1] < z0 - 500 or c[0, 1] > z1 + 500:
            continue
        pts = ((c - [x0, z0]) * s).ravel().tolist()
        dr.polygon(pts, fill=tuple(int(v) for v in cols[i]))
    img.save(out)
    print("wrote", out, img.size)


def main():
    lc = np.asarray(Image.open(ov.PUBLIC_DATA / "landcover.png"))
    lcmeta = json.loads((ov.PUBLIC_DATA / "landcover.json").read_text())
    bld = read_buildings(ov.PUBLIC_DATA / "buildings.bin")
    roads = read_roads(ov.PUBLIC_DATA / "roads.bin")
    ov.SHOTS.mkdir(exist_ok=True)
    B = ov.WORLD_BOUNDS
    render((B["minX"], B["minZ"], B["maxX"], B["maxZ"]), 1400, ov.SHOTS / "data-overview.png", bld, roads, lc, lcmeta)
    # San Francisco (Presidio .. Hunters Point, incl. Alcatraz + Treasure Island)
    render((-13500, -24500, 3500, -9000), 1600, ov.SHOTS / "data-sf.png", bld, roads, lc, lcmeta, road_w=2)
    render((-4500, -24000, 2500, -17000), 1400, ov.SHOTS / "data-downtown.png", bld, roads, lc, lcmeta, road_w=3)
    render((-3500, -3500, 3500, 3000), 1200, ov.SHOTS / "data-sfo.png", bld, roads, lc, lcmeta, road_w=3)


if __name__ == "__main__":
    main()
