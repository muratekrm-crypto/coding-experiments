"""Build public/data/landcover.png (+ landcover.json): RGBA raster over WORLD_BOUNDS.

    R = water        (255 = open water: ocean/Bay polygon, lakes, reservoirs, rivers, salt ponds)
    G = vegetation   (parks, forest, scrub, grass, golf, cemeteries, wetlands, ESA land-cover background)
    B = urban        (developed land use, airport aprons, parking, piers, building + road density)
    A = 255 always   (so browsers never premultiply)

Row 0 = NORTH edge (minZ), column 0 = WEST edge (minX). Pixel (i, j) covers
x in [minX + i*dx, minX + (i+1)*dx], z in [minZ + j*dz, minZ + (j+1)*dz] (texel centres at +0.5).

Polygons are rasterised with Pillow ImageDraw at SS x supersampling, then box-downsampled for soft edges.
Uses (if cached) buildings + road segments to add built-up density to B.

    python3 tools/data/build_landcover.py            # needs network only on first run (Overture cache)
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

import numpy as np
import shapely
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
import overture as ov  # noqa: E402

W = 2048
SS = 4
B_ = ov.WORLD_BOUNDS
WIDTH_M = B_["maxX"] - B_["minX"]
DEPTH_M = B_["maxZ"] - B_["minZ"]
H = int(round(W * DEPTH_M / WIDTH_M))
SW, SH = W * SS, H * SS
DX, DZ = WIDTH_M / W, DEPTH_M / H


# ---------------------------------------------------------------------------------------------
def to_px(geom):
    """lon/lat geometry -> geometry in supersampled pixel coordinates."""

    def f(c):
        x, z = ov.lonlat_to_local(c[:, 0], c[:, 1])
        return np.column_stack([(x - B_["minX"]) / WIDTH_M * SW, (z - B_["minZ"]) / DEPTH_M * SH])

    return shapely.transform(geom, f)


class Layer:
    """One supersampled 8-bit layer; values combine with max()."""

    def __init__(self, name):
        self.name = name
        self.img = Image.new("L", (SW, SH), 0)
        self.draw = ImageDraw.Draw(self.img)

    def polygon(self, g, value):
        for p in shapely.get_parts(g):
            t = shapely.get_type_id(p)
            if t == 3:
                ext = np.asarray(p.exterior.coords)
                if len(ext) >= 3:
                    self._poly(ext, value)
                    for ring in p.interiors:
                        r = np.asarray(ring.coords)
                        if len(r) >= 3:
                            self._poly(r, 0)
            elif t in (6, 7):
                self.polygon(p, value)

    def _poly(self, c, value):
        # later draws overwrite earlier ones; draw_sorted() orders by value so max() wins on overlap
        self.draw.polygon(c.ravel().tolist(), fill=int(value))

    def line(self, g, value, width_m):
        w = max(1, int(round(width_m / DX * SS)))
        for p in shapely.get_parts(g):
            t = shapely.get_type_id(p)
            if t == 1:
                c = np.asarray(p.coords)
                if len(c) >= 2:
                    self.draw.line(c.ravel().tolist(), fill=int(value), width=w, joint="curve")
            elif t == 5:
                self.line(p, value, width_m)

    def dot(self, x, y, value, radius_m):
        r = radius_m / DX * SS
        self.draw.ellipse([x - r, y - r, x + r, y + r], fill=int(value))

    def down(self):
        """-> float32 array (H, W) in 0..1 (box filter = area coverage)."""
        small = self.img.reduce(SS)
        return np.asarray(small, dtype=np.float32) / 255.0


def draw_sorted(layer, geoms, values, kind="polygon", widths=None):
    """Draw geometries in increasing value order, so where they overlap the max value wins."""
    order = np.argsort(values, kind="stable")
    for i in order:
        if values[i] <= 0:
            continue
        g = geoms[i]
        if g is None:
            continue
        if kind == "polygon":
            layer.polygon(g, values[i])
        else:
            layer.line(g, values[i], widths[i])


# ---------------------------------------------------------------------------------------------
WATER_POLY = {
    # (subtype, class) or subtype -> value. Polygons only.
    "ocean": 255, "lake": 255, "reservoir": 255, "pond": 255, "river": 255, "canal": 255,
    ("water", "water"): 255, ("water", "wastewater"): 255, ("water", "tidal_channel"): 255,
    ("water", "dock"): 255, ("human_made", "salt_pond"): 255, ("physical", "strait"): 255,
    ("stream", "stream"): 255,
}
LAND_VEG = {  # base/land (subtype, class) -> vegetation value
    ("forest", "wood"): 255, ("forest", "forest"): 255,
    ("shrub", "scrub"): 205, ("shrub", "shrubbery"): 190, ("shrub", "heath"): 190, ("shrub", "shrub"): 190,
    ("grass", "grassland"): 170, ("grass", "grass"): 170, ("wetland", "wetland"): 175,
}
LANDUSE_VEG = {
    "park": 225, "dog_park": 150, "village_green": 190, "garden": 190, "flowerbed": 170,
    "golf_course": 225, "fairway": 235, "green": 235, "tee": 230, "rough": 225, "driving_range": 200,
    "cemetery": 195, "grave_yard": 175, "grass": 175, "pitch": 150, "recreation_ground": 160,
    "playground": 70, "allotments": 175, "plant_nursery": 150, "orchard": 205, "vineyard": 185,
    "meadow": 180, "farmland": 150, "nature_reserve": 160, "protected_landscape_seascape": 135,
    "state_park": 160, "wilderness_area": 190, "national_park": 170, "camp_site": 150, "zoo": 150,
    "wetland": 175, "forest": 240, "wood": 240, "greenfield": 120, "schoolyard": 60, "track": 40,
}
LANDUSE_URBAN = {
    "residential": 195, "garages": 190, "retail": 235, "commercial": 235, "industrial": 225,
    "institutional": 195, "brownfield": 150, "works": 205, "construction": 150, "school": 165,
    "university": 170, "college": 170, "kindergarten": 160, "music_school": 160, "hospital": 205,
    "clinic": 195, "religious": 180, "military": 120, "railway": 185, "highway": 200, "stadium": 185,
    "pedestrian": 190, "plaza": 200, "landfill": 90, "quarry": 60, "theme_park": 150, "marina": 140,
    "farmyard": 90, "greenhouse_horticulture": 150, "schoolyard": 150,
}
INFRA_URBAN = {
    "apron": 255, "taxiway": 255, "runway": 255, "helipad": 200, "parking": 225, "parking_space": 200,
    "pier": 190, "platform": 200, "substation": 190, "plant": 200, "storage_tank": 210,
    "airport": 120, "international_airport": 120, "waste_disposal": 150, "generator": 0,
}
LANDCOVER_VEG = {"forest": 230, "shrub": 185, "grass": 155, "wetland": 160, "crop": 130}
ROAD_URBAN = {  # class -> (value, width m)
    "motorway": (255, 30), "trunk": (240, 22), "primary": (230, 16), "secondary": (220, 13),
    "tertiary": (210, 11), "residential": (180, 8), "unclassified": (170, 7), "service": (130, 5),
    "living_street": (170, 6),
}


def build(out_dir=ov.PUBLIC_DATA):
    t0 = time.time()
    ov.log(f"landcover grid {W} x {H} (pixel {DX:.2f} x {DZ:.2f} m), supersample {SS}x")
    cols_base = ["id", "names", "subtype", "class", "geometry"]
    water = ov.fetch("base", "water", cols_base + ["is_salt", "is_intermittent", "level"], "water")
    land = ov.fetch("base", "land", cols_base + ["surface", "elevation"], "land")
    landuse = ov.fetch("base", "land_use", cols_base + ["surface", "level"], "land_use")
    lcover = ov.fetch("base", "land_cover", ["id", "subtype", "cartography", "geometry"], "land_cover")
    infra = ov.fetch("base", "infrastructure", cols_base + ["surface", "level"], "infrastructure")

    # ---------------- water ----------------
    L_water = Layer("water")
    g = to_px(ov.geometries(water))
    st = np.array(water.column("subtype").to_pylist(), dtype=object)
    cl = np.array(water.column("class").to_pylist(), dtype=object)
    gt = shapely.get_type_id(g)
    lvl = np.array([v if v is not None else 0 for v in water.column("level").to_pylist()], np.int32)
    gt = np.where(lvl < 0, 0, gt)  # culverted / underground water (level < 0) is not visible
    vals = np.zeros(len(g), np.int32)
    for i in range(len(g)):
        if gt[i] in (3, 6):
            vals[i] = WATER_POLY.get((st[i], cl[i]), WATER_POLY.get(st[i], 0))
    # ocean polygon first, then everything else (all 255 anyway)
    draw_sorted(L_water, g, vals)
    # rivers as lines (wide ones are also polygons)
    for i in np.where((gt == 1) | (gt == 5))[0]:
        if st[i] == "river":
            L_water.line(g[i], 255, 25)
        elif st[i] == "canal" and cl[i] == "canal":
            L_water.line(g[i], 255, 12)
    # golf water hazards
    lu_g = to_px(ov.geometries(landuse))
    lu_cl = np.array(landuse.column("class").to_pylist(), dtype=object)
    lu_st = np.array(landuse.column("subtype").to_pylist(), dtype=object)
    for i in np.where(lu_cl == "water_hazard")[0]:
        L_water.polygon(lu_g[i], 255)
    water_a = L_water.down()
    del L_water
    ov.log(f"water done ({time.time() - t0:.0f}s), water fraction {water_a.mean():.3f}")

    # ---------------- vegetation (explicit) ----------------
    L_veg = Layer("veg")
    lg = to_px(ov.geometries(land))
    lst = np.array(land.column("subtype").to_pylist(), dtype=object)
    lcl = np.array(land.column("class").to_pylist(), dtype=object)
    lgt = shapely.get_type_id(lg)
    vals = np.array(
        [LAND_VEG.get((lst[i], lcl[i]), 0) if lgt[i] in (3, 6) else 0 for i in range(len(lg))], np.int32
    )
    draw_sorted(L_veg, lg, vals)
    # single trees (street trees etc.) as small soft dots
    for i in np.where((lst == "tree") & (lgt == 4))[0]:
        p = lg[i]
        L_veg.dot(p.x, p.y, 110, 5.0)
    vals = np.array(
        [LANDUSE_VEG.get(lu_cl[i], 0) if shapely.get_type_id(lu_g[i]) in (3, 6) else 0 for i in range(len(lu_g))],
        np.int32,
    )
    draw_sorted(L_veg, lu_g, vals)
    veg_e = L_veg.down()
    del L_veg

    # landuse-only park mask (used to suppress urban inside parks)
    L_park = Layer("park")
    pv = np.array([v if lu_st[i] in ("park", "golf", "cemetery", "protected") else 0 for i, v in enumerate(vals)], np.int32)
    draw_sorted(L_park, lu_g, pv)
    park = L_park.down()
    del L_park
    ov.log(f"vegetation done ({time.time() - t0:.0f}s)")

    # ---------------- urban (explicit) ----------------
    L_urb = Layer("urban")
    vals = np.array(
        [LANDUSE_URBAN.get(lu_cl[i], 0) if shapely.get_type_id(lu_g[i]) in (3, 6) else 0 for i in range(len(lu_g))],
        np.int32,
    )
    draw_sorted(L_urb, lu_g, vals)
    ig = to_px(ov.geometries(infra))
    icl = np.array(infra.column("class").to_pylist(), dtype=object)
    igt = shapely.get_type_id(ig)
    vals = np.array([INFRA_URBAN.get(icl[i], 0) if igt[i] in (3, 6) else 0 for i in range(len(ig))], np.int32)
    draw_sorted(L_urb, ig, vals)
    # runways / taxiways as lines (Overture infrastructure lines) - widths in metres
    for i in np.where((igt == 1) | (igt == 5))[0]:
        if icl[i] == "runway":
            L_urb.line(ig[i], 255, 60)
        elif icl[i] == "taxiway":
            L_urb.line(ig[i], 240, 25)
    urb_e = L_urb.down()
    del L_urb
    ov.log(f"urban land use done ({time.time() - t0:.0f}s)")

    # ---------------- built density from buildings + roads (optional caches) ----------------
    dens = np.zeros((H, W), np.float32)
    bpath = ov.CACHE / "buildings.parquet"
    if bpath.exists():
        import pyarrow.parquet as pq

        bt = pq.read_table(bpath, columns=["geometry"])
        L_b = Layer("bld")
        for p in to_px(ov.geometries(bt)):
            L_b.polygon(p, 255)
        cov = L_b.down()  # building coverage fraction per pixel
        del L_b
        # neighbourhood coverage: ~35% footprint coverage = fully urban
        cov_img = Image.fromarray((cov * 255).astype(np.uint8)).filter(ImageFilter.BoxBlur(3))
        dens = np.maximum(dens, np.clip(np.asarray(cov_img, np.float32) / 255.0 / 0.30, 0, 1) * 0.9)
        ov.log(f"building density done ({time.time() - t0:.0f}s)")
    spath = ov.CACHE / "segments.parquet"
    if spath.exists():
        import pyarrow.parquet as pq

        stbl = pq.read_table(spath, columns=["subtype", "class", "geometry"])
        L_r = Layer("roads")
        rg = to_px(ov.geometries(stbl))
        rst = stbl.column("subtype").to_pylist()
        rcl = stbl.column("class").to_pylist()
        for i in range(len(rg)):
            if rst[i] == "road" and rcl[i] in ROAD_URBAN:
                v, w = ROAD_URBAN[rcl[i]]
                L_r.line(rg[i], v, w)
        roads = L_r.down()
        del L_r
        dens = np.maximum(dens, roads)
        ov.log(f"road density done ({time.time() - t0:.0f}s)")

    # ---------------- background ESA land cover ----------------
    lc_g = to_px(ov.geometries(lcover))
    carto = lcover.column("cartography").combine_chunks()
    maxz = np.array(carto.field("max_zoom").to_pylist(), dtype=np.float64)
    lc_st = np.array(lcover.column("subtype").to_pylist(), dtype=object)
    detailed = maxz >= 15
    L_bgv = Layer("bgveg")
    vals = np.array([LANDCOVER_VEG.get(s, 0) if d else 0 for s, d in zip(lc_st, detailed)], np.int32)
    draw_sorted(L_bgv, lc_g, vals)
    veg_bg = L_bgv.down()
    del L_bgv
    L_bgu = Layer("bgurb")
    vals = np.array([170 if (s == "urban" and d) else 0 for s, d in zip(lc_st, detailed)], np.int32)
    draw_sorted(L_bgu, lc_g, vals)
    urb_bg = L_bgu.down()
    del L_bgu
    ov.log(f"background land cover done ({time.time() - t0:.0f}s)")

    # ---------------- combine ----------------
    def soften(a, r=0.8):
        img = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))
        return np.asarray(img, np.float32) / 255.0

    urb_expl = np.maximum(urb_e, dens)
    veg = np.maximum(veg_e, veg_bg * (1 - urb_expl))
    urb = np.maximum(urb_expl * (1 - 0.65 * park), urb_bg * (1 - veg_e))
    land_frac = 1 - water_a
    veg = soften(veg) * land_frac
    urb = soften(urb) * land_frac

    rgba = np.empty((H, W, 4), np.uint8)
    rgba[..., 0] = np.clip(np.round(water_a * 255), 0, 255)
    rgba[..., 1] = np.clip(np.round(veg * 255), 0, 255)
    rgba[..., 2] = np.clip(np.round(urb * 255), 0, 255)
    rgba[..., 3] = 255
    out_dir.mkdir(parents=True, exist_ok=True)
    png = out_dir / "landcover.png"
    Image.fromarray(rgba, "RGBA").save(png, optimize=True)
    meta = {
        "version": 1,
        "width": W,
        "height": H,
        "bounds": {k: B_[k] for k in ("minX", "maxX", "minZ", "maxZ")},
        "latlon": ov.WORLD_LATLON,
        "pixelSize": {"x": DX, "z": DZ},
        "layout": "row 0 = north edge (minZ), col 0 = west edge (minX); pixel (i,j) covers "
        "x in [minX+i*dx, minX+(i+1)*dx], z in [minZ+j*dz, minZ+(j+1)*dz]; texel centre at +0.5",
        "channels": {
            "r": "water 0..255 (255 = open water: ocean, Bay, lakes, reservoirs, rivers, salt ponds)",
            "g": "vegetation/park intensity 0..255 (forest 255 > park/golf ~230 > scrub ~200 > grass ~170)",
            "b": "urban/developed intensity 0..255 (land use, aprons, parking, building + road density)",
            "a": "always 255",
        },
        "source": f"Overture Maps {ov.RELEASE} (base: water, land, land_use, land_cover, infrastructure; "
        "buildings; transportation) - OSM ODbL / ESA WorldCover CC-BY",
    }
    (out_dir / "landcover.json").write_text(json.dumps(meta, indent=2))
    ov.log(f"wrote {png} ({png.stat().st_size / 1e6:.2f} MB) in {time.time() - t0:.0f}s")
    return rgba


if __name__ == "__main__":
    build()
