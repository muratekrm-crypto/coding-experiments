"""Shared helpers for the SF Flight Sim data pipeline.

- Geographic constants mirroring src/core/geo.js (local metres, +X east, +Z south, origin SFO).
- Spatially-selective reads of Overture Maps GeoParquet on S3: we read each file's parquet footer
  (cached in .cache/overture/footers/), use the row-group statistics of the bbox.* struct columns to
  pick only row groups intersecting the world area, and fetch those in parallel threads. Results are
  cached as local parquet files in .cache/overture/, so re-running a build script is offline and fast.

Never downloads whole Overture files (the buildings theme alone is ~277 GB).
"""
from __future__ import annotations

import json
import math
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import numpy as np
import pyarrow as pa
import pyarrow.compute as pc
import pyarrow.fs as pafs
import pyarrow.parquet as pq

ROOT = Path(__file__).resolve().parents[2]  # sf-flight-sim/
CACHE = ROOT / ".cache" / "overture"
PUBLIC_DATA = ROOT / "public" / "data"
SHOTS = ROOT / "shots"

RELEASE = os.environ.get("OVERTURE_RELEASE", "2026-09-23.1")
BUCKET = "overturemaps-us-west-2"
BASE = f"{BUCKET}/release/{RELEASE}/"

# ---------------------------------------------------------------------------------------------
# Geography (must match src/core/geo.js exactly)
# ---------------------------------------------------------------------------------------------
ORIGIN_LAT = 37.6213
ORIGIN_LON = -122.3790
_phi = math.radians(ORIGIN_LAT)
M_PER_DEG_LAT = 111132.954 - 559.822 * math.cos(2 * _phi) + 1.175 * math.cos(4 * _phi)
M_PER_DEG_LON = 111412.84 * math.cos(_phi) - 93.5 * math.cos(3 * _phi) + 0.118 * math.cos(5 * _phi)

WORLD_LATLON = dict(south=37.45, north=37.96, west=-122.65, east=-122.10)


def lonlat_to_local(lon, lat):
    """lon/lat (degrees, scalars or numpy arrays) -> (x east, z south) metres."""
    x = (np.asarray(lon, dtype=np.float64) - ORIGIN_LON) * M_PER_DEG_LON
    z = -(np.asarray(lat, dtype=np.float64) - ORIGIN_LAT) * M_PER_DEG_LAT
    return x, z


def local_to_lonlat(x, z):
    lat = ORIGIN_LAT - np.asarray(z, dtype=np.float64) / M_PER_DEG_LAT
    lon = ORIGIN_LON + np.asarray(x, dtype=np.float64) / M_PER_DEG_LON
    return lon, lat


_sw = lonlat_to_local(WORLD_LATLON["west"], WORLD_LATLON["south"])
_ne = lonlat_to_local(WORLD_LATLON["east"], WORLD_LATLON["north"])
WORLD_BOUNDS = dict(minX=float(_sw[0]), maxX=float(_ne[0]), minZ=float(_ne[1]), maxZ=float(_sw[1]))

# (xmin, ymin, xmax, ymax) in lon/lat
WORLD_BBOX = (WORLD_LATLON["west"], WORLD_LATLON["south"], WORLD_LATLON["east"], WORLD_LATLON["north"])


def to_local_geom(geom):
    """shapely geometry in lon/lat -> same geometry in local metres (x, z)."""
    import shapely

    def f(coords):
        x, z = lonlat_to_local(coords[:, 0], coords[:, 1])
        return np.column_stack([x, z])

    return shapely.transform(geom, f)


def geoms_to_local(geoms):
    """Vectorised version of to_local_geom for an array of shapely geometries."""
    import shapely

    def f(coords):
        x, z = lonlat_to_local(coords[:, 0], coords[:, 1])
        return np.column_stack([x, z])

    return shapely.transform(np.asarray(geoms, dtype=object), f)


# ---------------------------------------------------------------------------------------------
# S3 access
# ---------------------------------------------------------------------------------------------
_S3 = None


def s3():
    global _S3
    if _S3 is None:
        kw = dict(anonymous=True, region="us-west-2", connect_timeout=30, request_timeout=120)
        proxy = os.environ.get("HTTPS_PROXY") or os.environ.get("https_proxy")
        if proxy:
            kw["proxy_options"] = proxy
        _S3 = pafs.S3FileSystem(**kw)
    return _S3


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def list_files(theme: str, typ: str):
    infos = s3().get_file_info(pafs.FileSelector(f"{BASE}theme={theme}/type={typ}/"))
    return sorted(i.path for i in infos if i.path.endswith(".parquet"))


def _retry(fn, tries=5):
    for k in range(tries):
        try:
            return fn()
        except Exception as e:  # network hiccups through the proxy
            if k == tries - 1:
                raise
            log(f"  retry {k + 1} after error: {e!r}"[:200])
            time.sleep(1.5 * (k + 1))


def _footer_stats(path):
    def go():
        md = pq.ParquetFile(s3().open_input_file(path)).metadata
        names = [md.schema.column(j).path for j in range(md.num_columns)]
        idx = {n: names.index(n) for n in ("bbox.xmin", "bbox.xmax", "bbox.ymin", "bbox.ymax")}
        rgs = []
        for i in range(md.num_row_groups):
            rg = md.row_group(i)
            st = {k: rg.column(j).statistics for k, j in idx.items()}
            if any(s is None or not s.has_min_max for s in st.values()):
                box = [-180.0, 180.0, -90.0, 90.0]  # unknown -> always read
            else:
                box = [st["bbox.xmin"].min, st["bbox.xmax"].max, st["bbox.ymin"].min, st["bbox.ymax"].max]
            rgs.append([i, rg.num_rows, rg.total_byte_size, *box])
        return {"path": path, "num_rows": md.num_rows, "row_groups": rgs}

    return _retry(go)


def footer_index(theme: str, typ: str, threads: int = 32):
    """Row-group bbox index for every file of a theme/type (cached as JSON)."""
    out = CACHE / "footers" / f"{RELEASE}_{theme}_{typ}.json"
    if out.exists():
        return json.loads(out.read_text())
    out.parent.mkdir(parents=True, exist_ok=True)
    files = list_files(theme, typ)
    log(f"scanning {len(files)} parquet footers for {theme}/{typ} ...")
    res = []
    with ThreadPoolExecutor(threads) as ex:
        futs = [ex.submit(_footer_stats, p) for p in files]
        for k, f in enumerate(as_completed(futs)):
            res.append(f.result())
            if (k + 1) % 64 == 0:
                log(f"  {k + 1}/{len(files)}")
    res.sort(key=lambda r: r["path"])
    out.write_text(json.dumps(res))
    return res


def select_row_groups(index, bbox=WORLD_BBOX):
    """[(path, [row group ids...]), ...] whose bbox stats intersect bbox=(xmin, ymin, xmax, ymax)."""
    x0, y0, x1, y1 = bbox
    sel = []
    for f in index:
        ids = [
            rg[0]
            for rg in f["row_groups"]
            if rg[3] <= x1 and rg[4] >= x0 and rg[5] <= y1 and rg[6] >= y0
        ]
        if ids:
            sel.append((f["path"], ids))
    return sel


def _read_rgs(path, ids, columns, bbox):
    x0, y0, x1, y1 = bbox

    def go():
        pf = pq.ParquetFile(s3().open_input_file(path), pre_buffer=True)
        cols = list(dict.fromkeys(list(columns) + ["bbox"]))
        t = pf.read_row_groups(ids, columns=cols, use_threads=False)
        b = t.column("bbox").combine_chunks()
        m = pc.and_(
            pc.and_(pc.less_equal(b.field("xmin"), x1), pc.greater_equal(b.field("xmax"), x0)),
            pc.and_(pc.less_equal(b.field("ymin"), y1), pc.greater_equal(b.field("ymax"), y0)),
        )
        return t.filter(m)

    return _retry(go)


def fetch(theme: str, typ: str, columns, name: str, bbox=WORLD_BBOX, threads: int = 24, chunk: int = 2):
    """Fetch all rows of theme/type whose bbox intersects `bbox`, with the given columns.

    Cached as .cache/overture/<name>.parquet. Returns a pyarrow Table.
    """
    out = CACHE / f"{name}.parquet"
    if out.exists():
        return pq.read_table(out)
    index = footer_index(theme, typ)
    sel = select_row_groups(index, bbox)
    tasks = []
    for path, ids in sel:
        for k in range(0, len(ids), chunk):
            tasks.append((path, ids[k : k + chunk]))
    nrg = sum(len(t[1]) for t in tasks)
    nbytes = sum(
        rg[2] for f in index for rg in f["row_groups"] if any(f["path"] == p and rg[0] in ids for p, ids in sel)
    )
    log(f"fetching {theme}/{typ}: {nrg} row groups in {len(sel)} files (~{nbytes / 1e6:.0f} MB uncompressed, all columns)")
    parts = []
    t0 = time.time()
    with ThreadPoolExecutor(threads) as ex:
        futs = [ex.submit(_read_rgs, p, ids, columns, bbox) for p, ids in tasks]
        for k, f in enumerate(as_completed(futs)):
            t = f.result()
            if t.num_rows:
                parts.append(t)
            if (k + 1) % 20 == 0 or k + 1 == len(tasks):
                log(f"  {k + 1}/{len(tasks)} tasks, {sum(p.num_rows for p in parts)} rows, {time.time() - t0:.0f}s")
    if parts:
        table = pa.concat_tables(parts, promote_options="permissive")
    else:
        pf = pq.ParquetFile(s3().open_input_file(index[0]["path"]))
        table = pf.schema_arrow.empty_table().select(list(dict.fromkeys(list(columns) + ["bbox"])))
    out.parent.mkdir(parents=True, exist_ok=True)
    pq.write_table(table, out, compression="zstd")
    log(f"cached {table.num_rows} rows -> {out} ({out.stat().st_size / 1e6:.1f} MB)")
    return table


def primary_names(table):
    """names.primary as a python list (None where missing)."""
    if "names" not in table.column_names:
        return [None] * table.num_rows
    col = table.column("names").combine_chunks()
    return col.field("primary").to_pylist()


def geometries(table, col="geometry"):
    import shapely

    wkb = table.column(col).combine_chunks().to_numpy(zero_copy_only=False)
    return shapely.from_wkb(wkb)


if __name__ == "__main__":
    # quick CLI: python tools/data/overture.py buildings building  -> prints row-group selection size
    theme, typ = sys.argv[1], sys.argv[2]
    idx = footer_index(theme, typ)
    sel = select_row_groups(idx)
    print(len(sel), "files", sum(len(i) for _, i in sel), "row groups")
