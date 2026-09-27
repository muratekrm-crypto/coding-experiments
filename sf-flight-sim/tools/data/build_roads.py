"""Build public/data/roads.bin (+ roads.json): major road polylines from Overture transportation segments.

Included: motorway, trunk, primary, secondary, tertiary (+ their links) everywhere in WORLD_BOUNDS;
residential/unclassified/living_street inside the City of San Francisco only (see SF_ONLY).
Segments are split where Overture's linear-referenced road_flags / level_rules change (is_bridge,
is_tunnel, level), then merged into long polylines per (class, flags, level, name) and simplified.

Binary format (little endian) - decoded by src/data/roads.js:
  header (40 bytes)
    0  char[4] 'SFRD'   4 u16 version (1)   6 u16 flags (bit0: payload zlib-deflated)
    8  u32 count       12 u32 total vertices  16 f32 quant (m/unit)  20 f32 originX  24 f32 originZ
   28  u32 payload bytes  32 u32 names bytes  36 u32 reserved
  payload
    u8  cls[count]       0 motorway, 1 trunk, 2 primary, 3 secondary, 4 tertiary, 5 residential
    u8  flags[count]     bit0 bridge, bit1 tunnel, bit2 link (ramp)
    i8  level[count]     Overture level (0 ground, 1+ elevated, <0 below)
    varint name[count]   0 = unnamed, k = names[k-1]
    varint length[count] vertices per polyline
    zigzag-varint coords (first vertex delta from previous polyline's first vertex, then vertex deltas)
  names: UTF-8 JSON array of unique names

    python3 tools/data/build_roads.py
"""
from __future__ import annotations

import collections
import json
import struct
import sys
import time
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq
import shapely
from shapely.ops import substring

sys.path.insert(0, str(Path(__file__).parent))
import overture as ov  # noqa: E402
from build_buildings import morton2, uvarints, zigzag_varints  # noqa: E402

MAX_BYTES = 6 * 1024 * 1024
QUANT = 0.25
SIMPLIFY_TOL = 1.0
CLS = {"motorway": 0, "trunk": 1, "primary": 2, "secondary": 3, "tertiary": 4,
       "residential": 5, "unclassified": 5, "living_street": 5}
CLS_NAMES = ["motorway", "trunk", "primary", "secondary", "tertiary", "residential"]
SF_ONLY = {5}  # classes kept only inside San Francisco (residential); set() = everywhere (~+1.5 MB)


def pieces_for(line, flags_rules, level_rules, subclass):
    """Split a local-metre LineString into [(geom, bridge, tunnel, link, level), ...]."""
    cuts = {0.0, 1.0}
    rules = []
    for r in flags_rules or []:
        a, b = (r.get("between") or [0.0, 1.0])
        cuts.update([a, b])
        rules.append(("f", set(r.get("values") or []), a, b))
    for r in level_rules or []:
        a, b = (r.get("between") or [0.0, 1.0])
        cuts.update([a, b])
        rules.append(("l", r.get("value") or 0, a, b))
    cuts = sorted(c for c in cuts if 0.0 <= c <= 1.0)
    out = []
    for a, b in zip(cuts[:-1], cuts[1:]):
        if b - a < 1e-6:
            continue
        mid = 0.5 * (a + b)
        fl, lvl = set(), 0
        for kind, v, ra, rb in rules:
            if ra <= mid <= rb:
                if kind == "f":
                    fl |= v
                else:
                    lvl = int(v)
        if "is_under_construction" in fl or "is_abandoned" in fl:
            continue
        g = line if (a == 0.0 and b == 1.0) else substring(line, a, b, normalized=True)
        if g.is_empty or shapely.get_type_id(g) != 1 or g.length < 0.5:
            continue
        link = "is_link" in fl or subclass == "link"
        out.append((g, "is_bridge" in fl, "is_tunnel" in fl, link, lvl))
    return out


def build(out_dir=ov.PUBLIC_DATA):
    t0 = time.time()
    cols = ["id", "names", "subtype", "class", "subclass", "road_flags", "level_rules", "routes", "geometry"]
    t = ov.fetch("transportation", "segment", cols, "segments")
    st = t.column("subtype").to_pylist()
    cl = t.column("class").to_pylist()
    idx = [i for i in range(t.num_rows) if st[i] == "road" and cl[i] in CLS]
    t = t.take(idx)
    ov.log(f"{t.num_rows} candidate road segments")
    cl = t.column("class").to_pylist()
    sc = t.column("subclass").to_pylist()
    rf = t.column("road_flags").to_pylist()
    lr = t.column("level_rules").to_pylist()
    names = ov.primary_names(t)
    routes = t.column("routes").to_pylist()
    geoms = ov.geoms_to_local(ov.geometries(t))

    da = ov.fetch("divisions", "division_area", ["id", "names", "subtype", "class", "is_land", "geometry"],
                  "division_area")
    dn, dst, dland = ov.primary_names(da), da.column("subtype").to_pylist(), da.column("is_land").to_pylist()
    dgeo = ov.geoms_to_local(ov.geometries(da))
    sf_poly = [dgeo[i] for i in range(len(dn)) if dn[i] == "San Francisco" and dst[i] == "county" and dland[i]][0]
    sf_poly = shapely.buffer(sf_poly, 50.0)
    shapely.prepare(sf_poly)
    mid = shapely.line_interpolate_point(geoms, 0.5, normalized=True)
    in_sf = shapely.contains_xy(sf_poly, shapely.get_x(mid), shapely.get_y(mid))

    B = ov.WORLD_BOUNDS
    world = shapely.box(B["minX"], B["minZ"], B["maxX"], B["maxZ"])

    groups = collections.defaultdict(list)
    for i in range(t.num_rows):
        c = CLS[cl[i]]
        if c in SF_ONLY and not in_sf[i]:
            continue
        g = geoms[i]
        if shapely.get_type_id(g) != 1:
            continue
        name = names[i]
        if not name and routes[i]:
            refs = [r.get("ref") for r in routes[i] if r.get("ref")]
            name = refs[0] if refs else None
        for pg, br, tu, ln, lv in pieces_for(g, rf[i], lr[i], sc[i]):
            groups[(c, br, tu, ln, lv, name or "")].append(pg)
    ov.log(f"{sum(len(v) for v in groups.values())} pieces in {len(groups)} groups ({time.time() - t0:.0f}s)")

    lines = []  # (cls, flags, level, name, coords)
    for (c, br, tu, ln, lv, name), gs in groups.items():
        merged = shapely.line_merge(shapely.multilinestrings(gs))
        merged = shapely.intersection(merged, world)
        merged = shapely.simplify(merged, SIMPLIFY_TOL, preserve_topology=False)
        fl = (1 if br else 0) | (2 if tu else 0) | (4 if ln else 0)
        for p in shapely.get_parts(merged):
            if shapely.get_type_id(p) != 1 or p.length < 2.0:
                continue
            lines.append((c, fl, lv, name, shapely.get_coordinates(p)))
    ov.log(f"{len(lines)} merged polylines ({time.time() - t0:.0f}s)")

    # order: by class, then Morton order of the polyline midpoint (spatially coherent within a class)
    mids = np.array([ln[4][len(ln[4]) // 2] for ln in lines])
    mx = ((mids[:, 0] - B["minX"]) / (B["maxX"] - B["minX"]) * 65535).clip(0, 65535).astype(np.int64)
    mz = ((mids[:, 1] - B["minZ"]) / (B["maxZ"] - B["minZ"]) * 65535).clip(0, 65535).astype(np.int64)
    key = np.array([ln[0] for ln in lines], np.int64) * (1 << 33) + morton2(mx, mz).astype(np.int64)
    order = np.argsort(key, kind="stable")

    def encode(sel):
        ox, oz = np.float32(B["minX"]), np.float32(B["minZ"])
        qs, keep = [], []
        for k in sel:
            q = np.round((lines[k][4] - np.array([ox, oz], np.float64)) / QUANT).astype(np.int64)
            d = np.concatenate([[True], np.any(q[1:] != q[:-1], axis=1)])
            q = q[d]
            if len(q) >= 2:
                qs.append(q)
                keep.append(k)
        name_table, name_idx = [], {}
        nidx = []
        for k in keep:
            nm = lines[k][3]
            if nm:
                if nm not in name_idx:
                    name_idx[nm] = len(name_table) + 1
                    name_table.append(nm)
                nidx.append(name_idx[nm])
            else:
                nidx.append(0)
        lengths = np.array([len(q) for q in qs], np.uint64)
        allq = np.concatenate(qs)
        deltas = np.diff(allq, axis=0, prepend=np.zeros((1, 2), np.int64))
        starts = np.concatenate([[0], np.cumsum(lengths.astype(np.int64))[:-1]])
        firsts = allq[starts]
        deltas[starts] = firsts - np.vstack([np.zeros((1, 2), np.int64), firsts[:-1]])
        payload = (
            np.array([lines[k][0] for k in keep], np.uint8).tobytes()
            + np.array([lines[k][1] for k in keep], np.uint8).tobytes()
            + np.array([max(-128, min(127, lines[k][2])) for k in keep], np.int8).tobytes()
            + uvarints(np.array(nidx, np.uint64))
            + uvarints(lengths)
            + zigzag_varints(deltas.ravel())
        )
        names_json = json.dumps(name_table, ensure_ascii=False, separators=(",", ":")).encode()
        header = struct.pack("<4sHHIIfffIII", b"SFRD", 1, 0, len(keep), int(lengths.sum()), QUANT, ox, oz,
                             len(payload), len(names_json), 0)
        return header + payload + names_json, keep, int(lengths.sum())

    sel = list(order)
    blob, keep, nverts = encode(sel)
    # budget: drop SF residential, then tertiary, if needed
    for drop_cls in (5, 4):
        if len(blob) <= MAX_BYTES:
            break
        ov.log(f"roads.bin {len(blob) / 1e6:.2f} MB > budget, dropping class {CLS_NAMES[drop_cls]}")
        sel = [k for k in sel if lines[k][0] != drop_cls]
        blob, keep, nverts = encode(sel)
    assert len(blob) <= MAX_BYTES
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "roads.bin").write_bytes(blob)

    cls_counts = collections.Counter(lines[k][0] for k in keep)
    length_km = collections.Counter()
    for k in keep:
        c = lines[k][4]
        length_km[lines[k][0]] += float(np.sum(np.hypot(*np.diff(c, axis=0).T))) / 1000
    meta = {
        "version": 1,
        "file": "roads.bin",
        "bytes": len(blob),
        "count": len(keep),
        "vertices": nverts,
        "quant": QUANT,
        "classes": CLS_NAMES,
        "flags": {"1": "bridge", "2": "tunnel", "4": "link (ramp)"},
        "classCounts": {CLS_NAMES[c]: cls_counts[c] for c in sorted(cls_counts)},
        "classLengthKm": {CLS_NAMES[c]: round(length_km[c], 1) for c in sorted(length_km)},
        "bridges": int(sum(1 for k in keep if lines[k][1] & 1)),
        "tunnels": int(sum(1 for k in keep if lines[k][1] & 2)),
        "order": "sorted by class (motorway first), then Morton order of the polyline midpoint",
        "coverage": "motorway..tertiary (+links) everywhere; residential inside San Francisco only",
        "source": f"Overture Maps {ov.RELEASE} transportation/segment (OSM ODbL)",
    }
    (out_dir / "roads.json").write_text(json.dumps(meta, indent=2, ensure_ascii=False))
    ov.log(f"wrote roads.bin: {len(blob) / 1e6:.2f} MB, {len(keep)} polylines, {nverts} vertices "
           f"({time.time() - t0:.0f}s)")
    print(json.dumps({k: meta[k] for k in ("classCounts", "classLengthKm", "bridges", "tunnels")}, indent=1))
    return meta


if __name__ == "__main__":
    build()
