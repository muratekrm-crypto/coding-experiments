"""Build public/data/terrain.bin + terrain.json: real elevation + bathymetry for SF Flight Sim.

Source: AWS Terrain Tiles (Mapzen "terrarium" encoding, public dataset)
    https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png
    height_m = (R * 256 + G + B / 256) - 32768

Three nested, node-centred grids in local meters (src/core/geo.js equirectangular around SFO):

    far  : ~246 km square around the Bay at 16 x base spacing (~480 m)   <- zoom 10 (horizon ring)
    base : WORLD_BOUNDS exactly at ~30 m                                  <- zoom 12
    hi   : SF city / Golden Gate / Marin Headlands / SFO at ~15 m         <- zoom 13

Grids are hierarchically aligned: every base sample coincides with a hi sample (hi spacing = base / 2)
and every far sample coincides with a base sample (far spacing = 16 x base). The outer ~20 samples of
each finer grid are blended to the bilinear interpolation of the next coarser grid, so a runtime
"use the finest grid that contains the point" lookup is continuous across level boundaries.

File layout (little endian): for each level in terrain.json "levels" order, Int16 decimeters
(height_m = value * 0.1), row-major, row 0 = north (minZ), col 0 = west (minX). The whole payload is
gzip-compressed after per-row delta coding (see terrain.json "encoding").

    python3 tools/terrain/build_terrain.py          # downloads tiles once into .cache/terrain-tiles
    python3 tools/terrain/build_terrain.py --check  # verify geo math against node (src/core/geo.js)
"""
from __future__ import annotations

import gzip
import io
import json
import math
import os
import subprocess
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache" / "terrain-tiles"
OUT_DIR = ROOT / "public" / "data"
SHOTS = ROOT / "shots"
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"

# ---------------------------------------------------------------- geo (mirror of src/core/geo.js)
ORIGIN_LAT, ORIGIN_LON = 37.6213, -122.3790
_phi = ORIGIN_LAT * math.pi / 180
M_PER_DEG_LAT = 111132.954 - 559.822 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi)
M_PER_DEG_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)
WORLD_LATLON = dict(south=37.45, north=37.96, west=-122.65, east=-122.1)


def latlon_to_local(lat, lon):
    x = (np.asarray(lon, dtype=np.float64) - ORIGIN_LON) * M_PER_DEG_LON
    z = -(np.asarray(lat, dtype=np.float64) - ORIGIN_LAT) * M_PER_DEG_LAT
    return x, z


def local_to_latlon(x, z):
    lat = ORIGIN_LAT - np.asarray(z, dtype=np.float64) / M_PER_DEG_LAT
    lon = ORIGIN_LON + np.asarray(x, dtype=np.float64) / M_PER_DEG_LON
    return lat, lon


_sw = latlon_to_local(WORLD_LATLON["south"], WORLD_LATLON["west"])
_ne = latlon_to_local(WORLD_LATLON["north"], WORLD_LATLON["east"])
WORLD_BOUNDS = dict(minX=float(_sw[0]), maxX=float(_ne[0]), minZ=float(_ne[1]), maxZ=float(_sw[1]))

# ---------------------------------------------------------------- configuration
BASE_TARGET_SPACING = 30.0  # m
FAR_FACTOR = 16  # far spacing = 16 x base spacing
ROOT_HALF = 122_900.0  # far grid half-size (m) ~= quadtree root
# hi-res core (snapped outward to base samples)
HI_LATLON = dict(south=37.595, north=37.865, west=-122.535, east=-122.345)
BLEND_SAMPLES = 20  # blend band (in samples of the finer grid) towards the coarser grid
MIN_H, MAX_H = -3000.0, 3000.0


def check_geo():
    """Compare this file's projection with node running src/core/geo.js."""
    pts = [(37.7544, -122.4477), (37.9291, -122.5780), (37.45, -122.65), (37.96, -122.10), (37.8199, -122.4783)]
    js = (
        "import('./src/core/geo.js').then(g=>{const pts=" + json.dumps(pts) + ";"
        "console.log(JSON.stringify(pts.map(([a,b])=>{const p=g.latLonToLocal(a,b);return [p.x,p.z]})))})"
    )
    out = subprocess.run(["node", "-e", js], cwd=ROOT, capture_output=True, text=True, check=True).stdout
    ref = json.loads(out)
    worst = 0.0
    for (lat, lon), (rx, rz) in zip(pts, ref):
        x, z = latlon_to_local(lat, lon)
        worst = max(worst, abs(float(x) - rx), abs(float(z) - rz))
        print(f"  ({lat:.4f},{lon:.4f}) py=({float(x):.4f},{float(z):.4f}) node=({rx:.4f},{rz:.4f})")
    print(f"  max |py - node| = {worst:.2e} m")
    assert worst < 1e-6, "geo mismatch with src/core/geo.js"


# ---------------------------------------------------------------- tiles
def tile_path(z, x, y):
    return CACHE / str(z) / str(x) / f"{y}.png"


def fetch_tile(z, x, y):
    p = tile_path(z, x, y)
    if p.exists() and p.stat().st_size > 0:
        return p
    p.parent.mkdir(parents=True, exist_ok=True)
    url = URL.format(z=z, x=x, y=y)
    for attempt in range(5):
        try:
            with urllib.request.urlopen(url, timeout=60) as r:
                data = r.read()
            tmp = p.with_suffix(".tmp")
            tmp.write_bytes(data)
            tmp.rename(p)
            return p
        except Exception as e:  # noqa: BLE001
            if attempt == 4:
                raise RuntimeError(f"failed to fetch {url}: {e}") from e
            time.sleep(1.5 * (attempt + 1))
    return p


def merc_px(lat, lon, z):
    """lat/lon (deg) -> global web-mercator pixel coords at zoom z (pixel (i,j) spans [i,i+1))."""
    n = 256 * (2**z)
    lat = np.clip(lat, -85.0, 85.0)
    px = (np.asarray(lon) + 180.0) / 360.0 * n
    phi = np.radians(lat)
    py = (1.0 - np.log(np.tan(phi) + 1.0 / np.cos(phi)) / math.pi) / 2.0 * n
    return px, py


class Mosaic:
    """Decoded terrarium tiles covering a lat/lon box at one zoom level."""

    def __init__(self, z, south, north, west, east, pad_px=4):
        self.z = z
        x0p, y1p = merc_px(south, west, z)
        x1p, y0p = merc_px(north, east, z)
        tx0, tx1 = int((x0p - pad_px) // 256), int((x1p + pad_px) // 256)
        ty0, ty1 = int((y0p - pad_px) // 256), int((y1p + pad_px) // 256)
        self.tx0, self.ty0 = tx0, ty0
        jobs = [(z, tx, ty) for ty in range(ty0, ty1 + 1) for tx in range(tx0, tx1 + 1)]
        print(f"  zoom {z}: {len(jobs)} tiles ({tx1 - tx0 + 1} x {ty1 - ty0 + 1})")
        with ThreadPoolExecutor(8) as ex:
            list(ex.map(lambda j: fetch_tile(*j), jobs))
        H = (ty1 - ty0 + 1) * 256
        W = (tx1 - tx0 + 1) * 256
        self.h = np.zeros((H, W), dtype=np.float32)
        for (_, tx, ty) in jobs:
            rgb = np.asarray(Image.open(tile_path(z, tx, ty)).convert("RGB"), dtype=np.float64)
            hh = rgb[..., 0] * 256.0 + rgb[..., 1] + rgb[..., 2] / 256.0 - 32768.0
            oy, ox = (ty - ty0) * 256, (tx - tx0) * 256
            self.h[oy : oy + 256, ox : ox + 256] = hh.astype(np.float32)

    def blur(self, radius):
        """Separable box blur (radius in px) — prefilter before downsampling."""
        if radius <= 0:
            return
        k = 2 * radius + 1
        a = self.h.astype(np.float64)
        for axis in (0, 1):
            pad = [(0, 0), (0, 0)]
            pad[axis] = (radius, radius)
            ap = np.pad(a, pad, mode="edge")
            c = np.cumsum(ap, axis=axis)
            c = np.concatenate([np.zeros_like(np.take(c, [0], axis=axis)), c], axis=axis)
            n = a.shape[axis]
            a = (np.take(c, np.arange(k, k + n), axis=axis) - np.take(c, np.arange(0, n), axis=axis)) / k
        self.h = a.astype(np.float32)

    def sample(self, lat, lon):
        """Bilinear sample at lat/lon arrays (pixel centres at +0.5)."""
        px, py = merc_px(lat, lon, self.z)
        fx = px - self.tx0 * 256 - 0.5
        fy = py - self.ty0 * 256 - 0.5
        H, W = self.h.shape
        fx = np.clip(fx, 0, W - 1.000001)
        fy = np.clip(fy, 0, H - 1.000001)
        ix = np.floor(fx).astype(np.int64)
        iy = np.floor(fy).astype(np.int64)
        tx = fx - ix
        ty = fy - iy
        h = self.h
        a = h[iy, ix] * (1 - tx) + h[iy, ix + 1] * tx
        b = h[iy + 1, ix] * (1 - tx) + h[iy + 1, ix + 1] * tx
        return a * (1 - ty) + b * ty


# ---------------------------------------------------------------- grids
class Grid:
    def __init__(self, name, min_x, min_z, dx, dz, w, h):
        self.name, self.min_x, self.min_z, self.dx, self.dz, self.w, self.h = name, min_x, min_z, dx, dz, w, h
        self.data = None  # float64 (h, w)

    @property
    def max_x(self):
        return self.min_x + (self.w - 1) * self.dx

    @property
    def max_z(self):
        return self.min_z + (self.h - 1) * self.dz

    def coords(self):
        xs = self.min_x + np.arange(self.w) * self.dx
        zs = self.min_z + np.arange(self.h) * self.dz
        return np.meshgrid(xs, zs)

    def bilinear(self, x, z):
        gx = np.clip((x - self.min_x) / self.dx, 0, self.w - 1)
        gz = np.clip((z - self.min_z) / self.dz, 0, self.h - 1)
        ix = np.minimum(np.floor(gx).astype(np.int64), self.w - 2)
        iz = np.minimum(np.floor(gz).astype(np.int64), self.h - 2)
        fx, fz = gx - ix, gz - iz
        d = self.data
        a = d[iz, ix] * (1 - fx) + d[iz, ix + 1] * fx
        b = d[iz + 1, ix] * (1 - fx) + d[iz + 1, ix + 1] * fx
        return a * (1 - fz) + b * fz

    def meta(self):
        return dict(
            name=self.name,
            width=self.w,
            height=self.h,
            minX=self.min_x,
            minZ=self.min_z,
            maxX=self.max_x,
            maxZ=self.max_z,
            dx=self.dx,
            dz=self.dz,
        )


def make_grids():
    B = WORLD_BOUNDS
    bw = round((B["maxX"] - B["minX"]) / BASE_TARGET_SPACING) + 1
    bh = round((B["maxZ"] - B["minZ"]) / BASE_TARGET_SPACING) + 1
    bdx = (B["maxX"] - B["minX"]) / (bw - 1)
    bdz = (B["maxZ"] - B["minZ"]) / (bh - 1)
    base = Grid("base", B["minX"], B["minZ"], bdx, bdz, bw, bh)

    # hi: snap the lat/lon box outward to base samples
    hx0, hz1 = latlon_to_local(HI_LATLON["south"], HI_LATLON["west"])
    hx1, hz0 = latlon_to_local(HI_LATLON["north"], HI_LATLON["east"])
    i0 = int(math.floor((float(hx0) - base.min_x) / bdx))
    i1 = int(math.ceil((float(hx1) - base.min_x) / bdx))
    j0 = int(math.floor((float(hz0) - base.min_z) / bdz))
    j1 = int(math.ceil((float(hz1) - base.min_z) / bdz))
    hi = Grid("hi", base.min_x + i0 * bdx, base.min_z + j0 * bdz, bdx / 2, bdz / 2, 2 * (i1 - i0) + 1, 2 * (j1 - j0) + 1)
    hi.base_offset = (i0, j0)

    # far: aligned to base samples, centred on the world, ~ROOT_HALF each side
    fdx, fdz = FAR_FACTOR * bdx, FAR_FACTOR * bdz
    cx = (B["minX"] + B["maxX"]) / 2
    cz = (B["minZ"] + B["maxZ"]) / 2
    n = 512  # far cells per side -> 513 samples
    a = round((base.min_x - (cx - n / 2 * fdx)) / fdx)
    b = round((base.min_z - (cz - n / 2 * fdz)) / fdz)
    far = Grid("far", base.min_x - a * fdx, base.min_z - b * fdz, fdx, fdz, n + 1, n + 1)
    return far, base, hi


def fill(grid, mosaic):
    X, Z = grid.coords()
    lat, lon = local_to_latlon(X, Z)
    grid.data = mosaic.sample(lat, lon).astype(np.float64)


def edge_weight(w, h, band):
    """0 on the outermost ring of samples, smoothly -> 1 at `band` samples inside."""
    ix = np.arange(w)
    iz = np.arange(h)
    dx = np.minimum(ix, w - 1 - ix)
    dz = np.minimum(iz, h - 1 - iz)
    d = np.minimum(dx[None, :], dz[:, None]).astype(np.float64)
    t = np.clip(d / band, 0, 1)
    return t * t * (3 - 2 * t)


def blend_into(fine, coarse, band):
    X, Z = fine.coords()
    c = coarse.bilinear(X, Z)
    w = edge_weight(fine.w, fine.h, band)
    fine.data = fine.data * w + c * (1 - w)


def quantize(a):
    return np.clip(np.round(a * 10.0), MIN_H * 10, MAX_H * 10).astype(np.int16)


def delta_rows(q):
    """Per-row delta coding (first column raw) — makes gzip ~2x more effective on smooth terrain."""
    d = q.astype(np.int32)
    out = d.copy()
    out[:, 1:] = d[:, 1:] - d[:, :-1]
    assert out.min() >= -32768 and out.max() <= 32767
    return out.astype("<i2")


def hillshade(a, dx, dz, az=315, alt=45):
    gz, gx = np.gradient(a, dz, dx)
    slope = np.arctan(np.hypot(gx, gz))
    aspect = np.arctan2(-gx, gz)
    azr = math.radians(360 - az + 90)
    altr = math.radians(alt)
    hs = np.sin(altr) * np.cos(slope) + np.cos(altr) * np.sin(slope) * np.cos(azr - aspect)
    return np.clip(hs, 0, 1)


def quicklook(grid, path, max_size=1600):
    a = grid.data
    hs = hillshade(a, grid.dx, grid.dz)
    rgb = np.zeros(a.shape + (3,), dtype=np.float64)
    land = a > 0.5
    # hypsometric tint
    t = np.clip(a / 800.0, 0, 1)[..., None]
    low = np.array([0.45, 0.62, 0.35])
    high = np.array([0.85, 0.78, 0.62])
    landc = low * (1 - t) + high * t
    d = np.clip(-a / 120.0, 0, 1)[..., None]
    water = np.array([0.55, 0.75, 0.9]) * (1 - d) + np.array([0.08, 0.2, 0.45]) * d
    rgb = np.where(land[..., None], landc * (0.35 + 0.75 * hs[..., None]), water * (0.7 + 0.3 * hs[..., None]))
    img = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8))
    s = max_size / max(img.size)
    if s < 1:
        img = img.resize((int(img.width * s), int(img.height * s)), Image.LANCZOS)
    img.save(path)
    print(f"  quick-look -> {path.relative_to(ROOT)}")


def main():
    t0 = time.time()
    print("geo check vs src/core/geo.js:")
    check_geo()
    if "--check" in sys.argv:
        return
    far, base, hi = make_grids()
    for g in (far, base, hi):
        print(f"  {g.name:4s}: {g.w} x {g.h}  spacing {g.dx:.3f} x {g.dz:.3f} m  x[{g.min_x:.0f},{g.max_x:.0f}] z[{g.min_z:.0f},{g.max_z:.0f}]")

    print("fetching tiles:")
    lat_s, lon_w = local_to_latlon(far.min_x, far.max_z)
    lat_n, lon_e = local_to_latlon(far.max_x, far.min_z)
    m9 = Mosaic(10, float(lat_s), float(lat_n), float(lon_w), float(lon_e))
    m9.blur(1)  # 120 m px, 3x3 box prefilter -> 480 m samples (keeps summits like Mt Diablo)
    m12 = Mosaic(12, **WORLD_LATLON)
    hlat_s, hlon_w = local_to_latlon(hi.min_x, hi.max_z)
    hlat_n, hlon_e = local_to_latlon(hi.max_x, hi.min_z)
    m13 = Mosaic(13, float(hlat_s), float(hlat_n), float(hlon_w), float(hlon_e))

    print("resampling:")
    fill(far, m9)
    fill(base, m12)
    fill(hi, m13)
    # Sacramento-San Joaquin Delta: leveed farm islands lie 2-8 m BELOW sea level. Without levees the
    # sea-level water plane would flood them into one huge lake on the horizon, so lift them to +1 m
    # (the deeper river channels stay water).
    FX, FZ = far.coords()
    flat_, flon_ = local_to_latlon(FX, FZ)
    delta = (flon_ > -121.87) & (flat_ > 37.70) & (far.data < 0) & (far.data > -9.0)
    far.data[delta] = 1.0
    print(f"  delta islands lifted: {int(delta.sum())} far samples")
    # deep ocean is irrelevant (water plane covers it) — keep the geometry tame
    far.data = np.maximum(far.data, -400.0)
    base.data = np.maximum(base.data, -400.0)
    hi.data = np.maximum(hi.data, -400.0)

    # consistency: finer grids fade into the coarser one at their borders
    blend_into(base, far, BLEND_SAMPLES)
    blend_into(hi, base, BLEND_SAMPLES * 2)
    # far samples inside base / base samples inside hi: take the finer data (decimated) so that
    # coarse LOD geometry matches fine geometry where they coincide
    fi0 = round((base.min_x - far.min_x) / far.dx)
    fj0 = round((base.min_z - far.min_z) / far.dz)
    fw = (base.w - 1) // FAR_FACTOR + 1
    fh = (base.h - 1) // FAR_FACTOR + 1
    far.data[fj0 : fj0 + fh, fi0 : fi0 + fw] = base.data[:: FAR_FACTOR, :: FAR_FACTOR][:fh, :fw]
    bi0, bj0 = hi.base_offset
    sub = hi.data[::2, ::2]
    base.data[bj0 : bj0 + sub.shape[0], bi0 : bi0 + sub.shape[1]] = sub

    print("sanity heights (finest grid containing the point):")
    checks = [
        ("Twin Peaks", 37.7544, -122.4477, "~280"),
        ("Mt Davidson", 37.7383, -122.4546, "~283"),
        ("Mt Tam East Peak", 37.9291, -122.5780, "~780"),
        ("San Bruno Mtn", 37.6878, -122.4337, "~400"),
        ("Golden Gate channel", 37.8185, -122.4780, "-90..-110"),
        ("Mid-Bay", 37.75, -122.35, "-5..-15"),
        ("SFO (pre-flatten)", 37.6213, -122.3790, "2..5"),
        ("Mt Diablo (far)", 37.8816, -121.9142, "~1170"),
        ("Farallones (far)", 37.6989, -123.0034, ">0 small"),
        ("Ocean 30 km W", 37.75, -122.85, "<0"),
    ]
    for name, lat, lon, expect in checks:
        x, z = latlon_to_local(lat, lon)
        x, z = float(x), float(z)
        for g in (hi, base, far):
            if g.min_x <= x <= g.max_x and g.min_z <= z <= g.max_z:
                h = float(g.bilinear(np.array([x]), np.array([z]))[0])
                r = max(400.0, 2 * g.dx)
                ox, oz = np.meshgrid(np.linspace(-r, r, 41), np.linspace(-r, r, 41))
                hm = float(g.bilinear(x + ox.ravel(), z + oz.ravel()).max())
                print(f"  {name:22s} {h:8.1f} m  (max within {r:.0f} m: {hm:7.1f}; expect {expect}; {g.name})")
                break

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    SHOTS.mkdir(parents=True, exist_ok=True)
    quicklook(base, SHOTS / "terrain-base-hillshade.png")
    quicklook(hi, SHOTS / "terrain-hi-hillshade.png")
    quicklook(far, SHOTS / "terrain-far-hillshade.png", 1000)

    # ---- write
    raw = io.BytesIO()
    levels = []
    offset = 0
    for g in (far, base, hi):
        q = quantize(g.data)
        payload = delta_rows(q).tobytes()
        m = g.meta()
        m.update(byteOffset=offset, byteLength=len(payload), minHeight=float(q.min()) / 10, maxHeight=float(q.max()) / 10)
        levels.append(m)
        raw.write(payload)
        offset += len(payload)
    raw_bytes = raw.getvalue()
    gz = gzip.compress(raw_bytes, compresslevel=9, mtime=0)
    (OUT_DIR / "terrain.bin").write_bytes(gz)
    meta = dict(
        version=1,
        encoding="int16-dm-rowdelta",
        compression="gzip",
        encodingDoc=(
            "gzip stream; after decompression each level is Int16 little-endian, row-major, row 0 = north (minZ), "
            "col 0 = west (minX); per row the first value is height in decimeters and each following value is the "
            "difference to its west neighbour (prefix-sum each row). height_m = value * scale + offset. "
            "Grids are node-centred: sample (i, j) is at x = minX + i*dx, z = minZ + j*dz."
        ),
        scale=0.1,
        offset=0.0,
        rawByteLength=len(raw_bytes),
        bounds=dict(minX=base.min_x, maxX=base.max_x, minZ=base.min_z, maxZ=base.max_z),
        worldLatLon=WORLD_LATLON,
        origin=dict(lat=ORIGIN_LAT, lon=ORIGIN_LON),
        levels=levels,
        source="AWS Terrain Tiles (terrarium; USGS 3DEP / NOAA / ETOPO / GMRT) zoom 10/12/13",
        built=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    )
    (OUT_DIR / "terrain.json").write_text(json.dumps(meta, indent=2))
    print(
        f"wrote public/data/terrain.bin {len(gz) / 1e6:.2f} MB (raw {len(raw_bytes) / 1e6:.2f} MB) + terrain.json"
        f" in {time.time() - t0:.1f}s"
    )


if __name__ == "__main__":
    main()
