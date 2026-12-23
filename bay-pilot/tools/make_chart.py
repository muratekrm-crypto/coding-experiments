# Draws the navigation chart used by the menu, the in-flight map and the panel GPS,
# in the manner of a visual sectional chart: elevation tints, relief, built-up areas, roads.
import json, sys, numpy as np, cv2, duckdb
from shapely import wkb
from encode_img import geoms, to_xz
P = 'data/'; X0 = Z0 = -24576.0; S = 57344.0; N = 5120; px = S / N; c = duckdb.connect()
h = np.load('raw/final_core.npy').astype(np.float32)[:3584, :3584]; h = cv2.resize(h, (N, N), interpolation=cv2.INTER_CUBIC); hs = cv2.GaussianBlur(h, (0, 0), 2.2)
def pts(g): return np.round((np.asarray(g.coords) - [X0, Z0]) / px * 16).astype(np.int32)
def fill(m, g, v):
    for p in ([g] if g.geom_type == 'Polygon' else [q for q in getattr(g, 'geoms', []) if q.geom_type == 'Polygon']): cv2.fillPoly(m, [pts(r) for r in [p.exterior, *p.interiors]], v, cv2.LINE_8, 4)
W = np.zeros((N, N), np.uint8); sea, lake, pier = geoms(False)
for g in sea: fill(W, g, 1)
for g in lake: fill(W, g, 1) if g.area > 15000 else None
for g in pier: fill(W, g, 0) if g.area > 4000 else None
lv = [0, 60, 150, 300, 460, 620, 900]; col = np.array([[214, 226, 190], [220, 228, 192], [231, 232, 198], [240, 229, 192], [238, 217, 172], [229, 200, 150], [214, 180, 130]], np.float32)
idx = np.clip(np.interp(hs, lv, np.arange(7)), 0, 5.999); i = idx.astype(int); f = (idx - i)[..., None]; f = np.clip((f - .35) / .3, 0, 1); img = col[i] * (1 - f) + col[i + 1] * f
rows = c.execute("select wkb from 'raw/ov_building.parquet'").fetchall(); import struct
# the first vertex of each footprint is close enough for a density map
xy = np.array([struct.unpack_from('<dd', bytes(r[0]), 13 if bytes(r[0])[1] == 3 else 22) for r in rows]); x = ((xy[:, 0] + 122.42) * 88094.3 - X0) / 64; z = (-(xy[:, 1] - 37.78) * 110992.3 - Z0) / 64; k = (x > 0) & (z > 0) & (x < 896) & (z < 896); D = np.zeros((896, 896), np.float32); np.add.at(D, (z[k].astype(int), x[k].astype(int)), 1); D = cv2.GaussianBlur(D, (0, 0), 1.6); U = cv2.resize(D, (N, N), interpolation=cv2.INTER_CUBIC); u = np.clip((U - 1.0) / .25, 0, 1)[..., None]; print('urban', float((u > .5).mean()))
img = img * (1 - u) + (np.array([247, 226, 132], np.float32) * .72 + img * .28) * u
gy, gx = np.gradient(cv2.GaussianBlur(h, (0, 0), 1.6), px); sl = np.stack([-gx, -gy], 0) * 2.6; n = np.sqrt(1 + (sl ** 2).sum(0)); shade = (sl[0] * -.55 + sl[1] * -.55 + .63) / n / .63; img *= np.clip(.62 + .38 * shade, .55, 1.12)[..., None]
ct = np.zeros((N, N), np.float32)
for e in range(75, 1300, 75):
    a = (hs > e).astype(np.uint8); d = cv2.morphologyEx(a, cv2.MORPH_GRADIENT, np.ones((2, 2), np.uint8)); ct = np.maximum(ct, d * (.42 if (e // 75) % 4 == 0 else .2))
ct[W > 0] = 0; img = img * (1 - ct[..., None]) + np.array([150, 104, 66], np.float32) * ct[..., None]
rd = {}
for cl, bb in c.execute("select class,wkb from 'raw/ov_roads.parquet' where subtype='road' and class in('motorway','trunk','primary','secondary') and coalesce(subclass,'')<>'link'").fetchall():
    g = to_xz(wkb.loads(bytes(bb))); rd.setdefault(cl, []).extend(pts(l) for l in ([g] if g.geom_type == 'LineString' else getattr(g, 'geoms', [])))
def roads(cls, w, colr, al):
    m = np.zeros((N, N), np.uint8)
    for k in cls: cv2.polylines(m, rd.get(k, []), False, 255, w, cv2.LINE_AA, 4)
    a = m[..., None].astype(np.float32) / 255 * al; return a, np.array(colr, np.float32)
wt = np.array([176, 212, 232], np.float32); dist = cv2.distanceTransform(W, cv2.DIST_L2, 5) * px; w3 = wt * (1 + .05 * np.exp(-dist / 260))[..., None] - np.array([10, 5, 1], np.float32) * np.clip(dist / 5000, 0, 1)[..., None]
img = np.where(W[..., None] > 0, w3, img)
for a, cc in [roads(['secondary'], 2, [170, 156, 140], .55), roads(['primary'], 3, [150, 132, 120], .75), roads(['motorway', 'trunk'], 9, [250, 246, 236], .95), roads(['motorway', 'trunk'], 5, [152, 92, 108], .95)]: img = img * (1 - a) + cc * a
edge = cv2.morphologyEx(W, cv2.MORPH_GRADIENT, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))).astype(np.float32); edge = cv2.GaussianBlur(edge, (0, 0), .8)[..., None] * .8; img = img * (1 - edge) + np.array([64, 104, 132], np.float32) * edge
# the great bridges, taken from the same axes the game builds them on
B = json.load(open(P + 'bridges.json'))
def ln(p, w, colr): cv2.polylines(img, [np.round((np.array(p, np.float64) - [X0, Z0]) / px * 16).astype(np.int32)], False, colr, w, cv2.LINE_AA, 4)
img = np.ascontiguousarray(np.clip(img, 0, 255).astype(np.uint8))
for kind, ow, lk, p in B:
    if kind in ('smh', 'rsr', 'dum', 'bay', 'fwy') and not lk: ln(p, 5, (152, 92, 108))
for p in [[[2782, -924], [3712, -2019], [4643, -3114]], [[4643, -3114], [5417, -3914], [8130, -4660]]]: ln(p, 9, (250, 246, 236)); ln(p, 5, (152, 92, 108))
gg = [[-5159 + .0922 * 1500, -4412.5 + .9957 * 1500], [-5159 - .0922 * 1100, -4412.5 - .9957 * 1100]]; ln(gg, 11, (250, 246, 236)); ln(gg, 7, (196, 62, 34))
out = cv2.resize(img, (2560, 2560), interpolation=cv2.INTER_AREA); from PIL import Image; I = Image.fromarray(out); I.save(P + 'chart.webp', quality=82, method=6); import os; print(os.path.getsize(P + 'chart.webp') // 1024, 'KB')
