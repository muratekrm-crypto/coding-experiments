"""Build public/data/buildings.bin (+ buildings.json) from Overture Maps buildings.

Selection
  - every building whose centroid is in the City & County of San Francisco (Overture division_area)
  - every building at SFO / OAK (within 150 m of the international_airport polygons)
  - elsewhere, the most visually important ones (footprint area x height, boosted close to SF / SFO)
    until MAX_COUNT
Dropped: underground, bridge structures (class bridge_structure; bridges are modelled as landmarks),
Sutro Tower (landmark), slender unnamed towers/crane legs, slivers < MIN_AREA m2.
Footprints: outer ring only (holes dropped), simplified with SIMPLIFY_TOL, counter-clockwise seen from
above (= CCW in lon/lat, GeoJSON RFC 7946), no closing duplicate vertex.
Heights: Overture `height`; else num_floors x 3.3 m; else a heuristic by kind/area/region with
deterministic jitter (hash of the Overture id).

Binary format (little endian) - decoded by src/data/buildings.js:
  header (40 bytes)
    0  char[4] magic 'SFBL'
    4  u16 version (1)          6  u16 flags (bit0: payload is zlib-deflated)
    8  u32 count               12  u32 total vertex count
   16  f32 quant (metres per coordinate unit)
   20  f32 originX             24  f32 originZ   (coordinate units are relative to this)
   28  u32 payload byte length 32  u32 names byte length   36  u32 reserved
  payload
    u16 height[count]     (decimetres above ground)
    u16 minHeight[count]  (decimetres)
    u8  kind[count]
    varint length[count]  (vertices in the outer ring)
    zigzag-varint coords  (per building: first vertex = delta from previous building's first vertex,
                           then deltas from the previous vertex; x then z; units of `quant`)
  names: UTF-8 JSON [[index, name], ...] for named buildings (tallest first)

    python3 tools/data/build_buildings.py
"""
from __future__ import annotations

import json
import struct
import sys
import time
import zlib
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq
import shapely

sys.path.insert(0, str(Path(__file__).parent))
import overture as ov  # noqa: E402

MAX_COUNT = 250_000
MAX_BYTES = 12 * 1024 * 1024
MIN_AREA = 15.0
SIMPLIFY_TOL = 0.6
QUANT = 0.2  # metres per coordinate unit
TILE = 1000.0  # sort buildings by 1 km tiles (row-major from the north-west), Morton order inside
FLOOR_H = 3.3
PROX_BOOST = 3.0  # score multiplier (1 + PROX_BOOST * exp(-d / PROX_RANGE)), d = distance to SF / SFO
PROX_RANGE = 4000.0
COMPRESS = False  # payload deflate (loader supports both); off = zero-cost decode

KIND = dict(generic=0, residential=1, commercial=2, industrial=3, civic=4, transport=5, other=6)
SUBTYPE_KIND = {
    "residential": 1, "commercial": 2, "industrial": 3, "education": 4, "religious": 4, "civic": 4,
    "medical": 4, "transportation": 5, "outbuilding": 6, "agricultural": 6, "military": 6,
    "entertainment": 2, "service": 6,
}
CLASS_KIND = {
    **dict.fromkeys(["house", "detached", "residential", "apartments", "terrace", "semidetached_house",
                     "dormitory", "houseboat", "static_caravan", "bungalow", "cabin", "farm"], 1),
    **dict.fromkeys(["commercial", "retail", "office", "hotel", "supermarket", "kiosk", "store"], 2),
    **dict.fromkeys(["industrial", "warehouse", "factory", "manufacture", "storage_tank", "digester",
                     "service"], 3),
    **dict.fromkeys(["school", "church", "university", "college", "hospital", "government", "public",
                     "library", "civic", "religious", "post_office", "fire_station", "cathedral", "chapel",
                     "mosque", "temple", "synagogue", "kindergarten", "museum", "stadium", "sports_hall",
                     "grandstand", "sports_centre", "townhall", "courthouse", "police", "shrine"], 4),
    **dict.fromkeys(["hangar", "train_station", "transportation", "parking", "control_tower",
                     "terminal"], 5),
    **dict.fromkeys(["garage", "garages", "shed", "carport", "roof", "hut", "greenhouse", "stable", "barn",
                     "shelter", "cowshed", "toilets", "boathouse", "bunker", "container", "tent"], 6),
}
LANDUSE_KIND = {
    "residential": 1, "garages": 1, "retail": 2, "commercial": 2, "industrial": 3, "works": 3,
    "brownfield": 3, "institutional": 4, "school": 4, "university": 4, "college": 4, "hospital": 4,
    "religious": 4, "military": 6, "railway": 5,
}


def hash01(s: str) -> float:
    return (zlib.crc32(s.encode()) & 0xFFFFFFFF) / 2**32


def heuristic_height(kind, area, in_sf, j):
    """Deterministic plausible height (m) when Overture has neither height nor floors."""
    if kind == 6:
        return 3.0 + 2.0 * j
    if in_sf:
        if kind in (0, 1):
            if area < 250:
                return 9.0 + 3.0 * j  # rowhouses / 2-3 storey over garage
            return 11.0 + 7.0 * j + min(10.0, area / 400.0)
        if kind == 2:
            return 10.0 + 12.0 * j + min(20.0, area / 300.0)
        if kind == 3:
            return 8.0 + 5.0 * j
        if kind == 5:
            return 10.0 + 8.0 * j
        return 10.0 + 8.0 * j
    # suburbs / elsewhere
    if kind in (0, 1):
        if area < 120:
            return 4.0 + 2.0 * j
        if area < 350:
            return 5.0 + 3.5 * j  # 1-2 storey houses
        return 8.0 + 6.0 * j + min(8.0, area / 500.0)  # apartment blocks
    if kind == 2:
        return 6.0 + 6.0 * j + min(10.0, area / 800.0)
    if kind == 3:
        return 7.0 + 5.0 * j
    if kind == 5:
        return 9.0 + 8.0 * j
    return 7.0 + 6.0 * j


def zigzag_varints(values: np.ndarray) -> bytes:
    """Vectorised LEB128 encoding of zigzag-mapped int64 values."""
    v = np.asarray(values, dtype=np.int64)
    u = ((v << 1) ^ (v >> 63)).astype(np.uint64)
    return uvarints(u)


def uvarints(u: np.ndarray) -> bytes:
    u = np.asarray(u, dtype=np.uint64)
    nbytes = np.ones(len(u), np.int64)
    t = u >> np.uint64(7)
    while True:
        m = t > 0
        if not m.any():
            break
        nbytes += m
        t = t >> np.uint64(7)
    out = np.zeros(int(nbytes.sum()), np.uint8)
    pos = np.concatenate([[0], np.cumsum(nbytes)[:-1]])
    t = u.copy()
    for k in range(int(nbytes.max())):
        m = nbytes > k
        b = (t[m] & np.uint64(0x7F)).astype(np.uint8)
        more = nbytes[m] > k + 1
        b[more] |= 0x80
        out[pos[m] + k] = b
        t[m] = t[m] >> np.uint64(7)
    return out.tobytes()


def morton2(x: np.ndarray, y: np.ndarray) -> np.ndarray:
    def part(v):
        v = v.astype(np.uint64) & np.uint64(0xFFFF)
        v = (v | (v << np.uint64(8))) & np.uint64(0x00FF00FF)
        v = (v | (v << np.uint64(4))) & np.uint64(0x0F0F0F0F)
        v = (v | (v << np.uint64(2))) & np.uint64(0x33333333)
        v = (v | (v << np.uint64(1))) & np.uint64(0x55555555)
        return v

    return part(x) | (part(y) << np.uint64(1))


def build(out_dir=ov.PUBLIC_DATA):
    t0 = time.time()
    cols = ["id", "names", "subtype", "class", "height", "min_height", "num_floors", "is_underground",
            "has_parts", "level", "roof_height", "geometry"]
    t = ov.fetch("buildings", "building", cols, "buildings")
    n0 = t.num_rows
    ov.log(f"{n0} buildings intersect the world bbox")

    ids = t.column("id").to_pylist()
    names = ov.primary_names(t)
    sub = t.column("subtype").to_pylist()
    cls = t.column("class").to_pylist()
    h_raw = np.array(t.column("height").to_pylist(), dtype=np.float64)
    mh_raw = np.array(t.column("min_height").to_pylist(), dtype=np.float64)
    nf = np.array(t.column("num_floors").to_pylist(), dtype=np.float64)
    und = np.array([bool(v) for v in t.column("is_underground").to_pylist()])

    geoms = ov.geoms_to_local(ov.geometries(t))

    # --- explode multipolygons, keep the outer ring only -------------------------------------
    parts, src = shapely.get_parts(geoms, return_index=True)
    ext = shapely.polygons(shapely.get_exterior_ring(parts))
    ext = shapely.simplify(ext, SIMPLIFY_TOL, preserve_topology=True)
    area = shapely.area(ext)
    cen = shapely.centroid(ext)
    cx, cz = shapely.get_x(cen), shapely.get_y(cen)
    ov.log(f"{len(parts)} footprints after exploding multipolygons ({time.time() - t0:.0f}s)")

    B = ov.WORLD_BOUNDS
    keep = (
        (area >= MIN_AREA)
        & ~und[src]
        & (cx >= B["minX"]) & (cx <= B["maxX"]) & (cz >= B["minZ"]) & (cz <= B["maxZ"])
    )
    cls_a = np.array(cls, dtype=object)[src]
    sub_a = np.array(sub, dtype=object)[src]
    name_a = np.array(names, dtype=object)[src]
    keep &= cls_a != "bridge_structure"
    keep &= name_a != "Sutro Tower"

    # --- regions --------------------------------------------------------------------------------
    da = pq.read_table(ov.CACHE / "division_area.parquet") if (ov.CACHE / "division_area.parquet").exists() else \
        ov.fetch("divisions", "division_area", ["id", "names", "subtype", "class", "is_land", "geometry"], "division_area")
    dn = ov.primary_names(da)
    dst = da.column("subtype").to_pylist()
    dland = da.column("is_land").to_pylist()
    dgeo = ov.geoms_to_local(ov.geometries(da))
    sf_poly = [dgeo[i] for i in range(len(dn)) if dn[i] == "San Francisco" and dst[i] == "county" and dland[i]][0]
    shapely.prepare(sf_poly)
    in_sf = shapely.contains_xy(sf_poly, cx, cz)

    infra = ov.fetch("base", "infrastructure", ["id", "names", "subtype", "class", "surface", "level", "geometry"],
                     "infrastructure")
    icl = np.array(infra.column("class").to_pylist(), dtype=object)
    igeo = ov.geoms_to_local(ov.geometries(infra))
    airports = shapely.union_all(shapely.buffer(igeo[icl == "international_airport"], 150.0))
    inames = np.array(ov.primary_names(infra), dtype=object)
    sfo_poly = shapely.union_all(igeo[(icl == "international_airport") & (inames == "San Francisco International Airport")])
    shapely.prepare(airports)
    in_apt = shapely.contains_xy(airports, cx, cz)

    # --- kind -----------------------------------------------------------------------------------
    kind = np.zeros(len(parts), np.uint8)
    for i in range(len(parts)):
        k = CLASS_KIND.get(cls_a[i])
        if k is None:
            k = SUBTYPE_KIND.get(sub_a[i], 0)
        kind[i] = k
    lu = ov.fetch("base", "land_use", ["id", "names", "subtype", "class", "surface", "level", "geometry"], "land_use")
    lucl = np.array(lu.column("class").to_pylist(), dtype=object)
    lug = ov.geoms_to_local(ov.geometries(lu))
    luk = np.array([LANDUSE_KIND.get(c, 0) for c in lucl], np.uint8)
    sel = (luk > 0) & np.isin(shapely.get_type_id(lug), [3, 6])
    tree = shapely.STRtree(lug[sel])
    unknown = np.where(kind == 0)[0]
    pi, gi = tree.query(shapely.points(cx[unknown], cz[unknown]), predicate="within")
    luk_sel = luk[sel]
    # smallest containing polygon wins -> process larger polygons first
    lu_area = shapely.area(lug[sel])
    order = np.argsort(-lu_area[gi])
    kind[unknown[pi[order]]] = luk_sel[gi[order]]
    kind[in_apt & (kind == 0)] = 5
    ov.log(f"kinds assigned ({time.time() - t0:.0f}s)")

    # --- heights --------------------------------------------------------------------------------
    h = h_raw[src].copy()
    mh = np.nan_to_num(mh_raw[src], nan=0.0)
    floors = nf[src]
    src_h = np.where(~np.isnan(h), 0, np.where(~np.isnan(floors), 1, 2))  # 0 data, 1 floors, 2 heuristic
    h = np.where(np.isnan(h) & ~np.isnan(floors), floors * FLOOR_H, h)
    for i in np.where(np.isnan(h))[0]:
        h[i] = heuristic_height(int(kind[i]), float(area[i]), bool(in_sf[i]), hash01(ids[src[i]]))
    h = np.clip(h, 2.5, 400.0)
    mh = np.clip(mh, 0.0, None)
    mh = np.where(mh >= h - 1.0, 0.0, mh)
    # slender unnamed tall structures (crane legs, stacks) render as odd pillars -> drop
    slender = (h > 60) & (area < 400) & (h / np.sqrt(np.maximum(area, 1)) > 8) & np.array([n is None for n in name_a])
    keep &= ~slender

    # --- selection ------------------------------------------------------------------------------
    must = keep & (in_sf | in_apt)
    rest = keep & ~must
    budget = MAX_COUNT - int(must.sum())
    # visual importance: footprint x height, boosted near SF / SFO (seen low and often: departures,
    # approaches, city tours) so Daly City, South San Francisco, San Bruno, Millbrae read as dense suburbs
    core = shapely.simplify(shapely.union_all([sf_poly, sfo_poly]), 50.0)
    ri0 = np.where(rest)[0]
    dist = np.full(len(parts), 1e9)
    dist[ri0] = shapely.distance(core, shapely.points(cx[ri0], cz[ri0]))
    prox = 1.0 + PROX_BOOST * np.exp(-dist / PROX_RANGE)
    score = area * (1.0 + np.maximum(0.0, h - 6.0) / 6.0) * prox
    ri = np.where(rest)[0]
    ri = ri[np.argsort(-score[ri], kind="stable")][: max(0, budget)]
    chosen = np.concatenate([np.where(must)[0], ri])
    ov.log(f"selected {len(chosen)}: SF {int((keep & in_sf).sum())}, airports {int((keep & in_apt & ~in_sf).sum())}, "
           f"elsewhere {len(ri)} of {int(rest.sum())} (min score kept {score[ri[-1]] if len(ri) else 0:.0f})")

    # --- order: 1 km tiles row-major from NW, Morton inside ---------------------------------------
    tx = np.floor((cx[chosen] - B["minX"]) / TILE).astype(np.int64)
    tz = np.floor((cz[chosen] - B["minZ"]) / TILE).astype(np.int64)
    ntx = int(np.ceil((B["maxX"] - B["minX"]) / TILE))
    mx = ((cx[chosen] - B["minX"]) - tx * TILE) / TILE * 1023
    mz = ((cz[chosen] - B["minZ"]) - tz * TILE) / TILE * 1023
    mort = morton2(mx.astype(np.int64), mz.astype(np.int64)).astype(np.int64)
    key = (tz * ntx + tx) * (1 << 21) + mort
    chosen = chosen[np.argsort(key, kind="stable")]

    # --- rings: quantise, CCW-from-above, drop closing + duplicate vertices ----------------------
    ox, oz = np.float32(B["minX"]), np.float32(B["minZ"])
    rings = []
    final = []
    for i in chosen:
        c = shapely.get_coordinates(ext[i])[:-1]
        q = np.round((c - np.array([ox, oz], dtype=np.float64)) / QUANT).astype(np.int64)
        # remove consecutive duplicates (incl. wrap-around)
        d = np.any(q != np.roll(q, 1, axis=0), axis=1)
        q = q[d]
        if len(q) < 3:
            continue
        x, z = q[:, 0].astype(np.float64), q[:, 1].astype(np.float64)
        s = np.sum(x * np.roll(z, -1) - np.roll(x, -1) * z)
        if s == 0:
            continue
        if s > 0:  # want negative signed area in (x, z) = counter-clockwise seen from above
            q = q[::-1]
        if len(q) > 65535:
            continue
        rings.append(q)
        final.append(i)
    final = np.array(final)
    count = len(final)
    lengths = np.array([len(r) for r in rings], np.int64)
    total = int(lengths.sum())
    ov.log(f"{count} rings, {total} vertices (avg {total / max(1, count):.1f})")

    # coordinate stream
    allq = np.concatenate(rings)
    deltas = np.diff(allq, axis=0, prepend=np.zeros((1, 2), np.int64))
    starts = np.concatenate([[0], np.cumsum(lengths)[:-1]])
    firsts = allq[starts]
    prev_first = np.vstack([np.zeros((1, 2), np.int64), firsts[:-1]])
    deltas[starts] = firsts - prev_first
    coord_bytes = zigzag_varints(deltas.ravel())

    hq = np.clip(np.round(h[final] * 10), 0, 65535).astype("<u2")
    mhq = np.clip(np.round(mh[final] * 10), 0, 65535).astype("<u2")
    kq = kind[final].astype(np.uint8)
    payload = hq.tobytes() + mhq.tobytes() + kq.tobytes() + uvarints(lengths.astype(np.uint64)) + coord_bytes
    flags = 0
    if COMPRESS:
        payload = zlib.compress(payload, 9)
        flags |= 1

    fn = name_a[final]
    named_idx = [int(k) for k in np.argsort(-h[final], kind="stable") if fn[k]]
    names_json = json.dumps([[k, fn[k]] for k in named_idx], ensure_ascii=False, separators=(",", ":")).encode()
    header = struct.pack("<4sHHIIfffIII", b"SFBL", 1, flags, count, total, QUANT, ox, oz, len(payload),
                         len(names_json), 0)
    assert len(header) == 40
    blob = header + payload + names_json
    assert len(blob) <= MAX_BYTES, f"buildings.bin too large: {len(blob)}"
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "buildings.bin").write_bytes(blob)

    # --- stats + meta ---------------------------------------------------------------------------
    fh = h[final]
    tallest = np.argsort(-fh)[:20]
    kinds = {k: int((kq == v).sum()) for k, v in KIND.items()}
    hsrc = src_h[final]
    meta = {
        "version": 1,
        "file": "buildings.bin",
        "bytes": len(blob),
        "count": count,
        "vertices": total,
        "quant": QUANT,
        "origin": {"x": float(ox), "z": float(oz)},
        "tileSize": TILE,
        "order": "sorted by 1 km tiles (row-major from the NW corner of WORLD_BOUNDS), Morton order inside a tile",
        "winding": "outer ring only, counter-clockwise seen from above (north up) = negative signed area in (x, z); "
                   "outward wall normal of edge i->i+1 is normalize(-dz, dx); no closing duplicate vertex",
        "kinds": {str(v): k for k, v in KIND.items()},
        "kindCounts": kinds,
        "regions": {
            "sanFrancisco": int(in_sf[final].sum()),
            "airports": int((in_apt[final] & ~in_sf[final]).sum()),
            "elsewhere": int((~in_sf[final] & ~in_apt[final]).sum()),
        },
        "heightSource": {"overture": int((hsrc == 0).sum()), "floors": int((hsrc == 1).sum()),
                         "heuristic": int((hsrc == 2).sum())},
        "tallest": [
            {"index": int(k), "name": fn[k], "height": round(float(fh[k]), 1), "x": round(float(cx[final[k]]), 1),
             "z": round(float(cz[final[k]]), 1)}
            for k in tallest
        ],
        "source": f"Overture Maps {ov.RELEASE} buildings (OSM ODbL + others)",
    }
    (out_dir / "buildings.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False))
    ov.log(f"wrote buildings.bin: {len(blob) / 1e6:.2f} MB, {count} buildings, {total} vertices "
           f"({time.time() - t0:.0f}s)")
    print(json.dumps({k: meta[k] for k in ("kindCounts", "regions", "heightSource")}, indent=1))
    print("tallest:")
    for r in meta["tallest"]:
        lon, lat = ov.local_to_lonlat(r["x"], r["z"])
        print(f"  {r['height']:6.1f} m  {r['name'] or '-':40s} {float(lat):.4f},{float(lon):.4f}")
    return meta


if __name__ == "__main__":
    build()
