# Data pipeline (imagery, landcover, buildings, roads)

Python 3.11 + `numpy scipy rasterio pyproj pyarrow shapely pillow` (`pip install …`). Every script is
re-runnable; raw downloads and intermediate results are cached in `.cache/data/` (gitignored), so a
re-run after the first one only redoes the processing.

```
python3 tools/data/imagery.py       # Sentinel-2 -> imagery-base.jpg, imagery-hi.jpg, imagery.json   (~5 min cold)
python3 tools/data/imagery.py --contact 2025 6 11   # thumbnails + cloud % of candidate scenes (scene choice)
python3 tools/data/landcover.py --hi  # Overture + WorldCover -> landcover.png/.json + landcover-hi.png/.json
python3 tools/data/buildings.py     # Overture buildings -> buildings.bin/.json (needs imagery for roof colours)
python3 tools/data/roads.py         # Overture segments -> roads.bin/.json
python3 tools/data/quicklook.py coast buildings roads   # QA overlays -> shots/data-qa-*.png
npx vitest run src/data/            # loaders + checks against the real files
```

`common.py` holds the local projection (exact replica of `src/core/geo.js`, see `tools/README.md`), the
raster `Grid` convention (row 0 = north edge = minZ, column 0 = west edge = minX, texel centres at +0.5)
and the Overture helpers: a cached footer scan of every parquet file of a theme that keeps only the
row groups whose `bbox.*` statistics intersect `WORLD_LATLON`, then parallel range reads of just those
row groups (cached per row group). The 277 GB buildings theme costs ~340 MB of footers + ~200 MB of
row groups.

Network: the agent proxy + CA bundle are picked up from the environment (`HTTPS_PROXY`,
`/root/.ccr/ca-bundle.crt`); GDAL reads COGs with `/vsicurl/` range requests (`AWS_NO_SIGN_REQUEST=YES`).

## Outputs (public/data/)

| file | size | what |
|------|------|------|
| `imagery-base.jpg` | 2428×2830, ~2.1 MB | WORLD_BOUNDS at ~20 m/px |
| `imagery-hi.jpg` | 1677×2886, ~1.5 MB | HI_BOUNDS at ~10 m/px |
| `imagery.json` | | exact local + lat/lon bounds, pixel sizes, dates, scenes, grade, attribution |
| `landcover.png` + `.json` | 2428×2830 RGBA, ~1.8 MB | coverage fractions: R water, G trees, B built-up, A grass/scrub/park |
| `landcover-hi.png` + `.json` | 1677×2886 RGBA, ~0.9 MB | same channels at 10 m over HI_BOUNDS (tree placement in the city) |
| `buildings.bin` + `.json` | ~8.1 MB | 262 000 footprints (all of SF + SFO + OAK, big/tall/named + a sample elsewhere) |
| `roads.bin` + `.json` | ~0.35 MB | 15 500 merged polylines, class / bridge / tunnel / link / one-way / level / lanes / name |

Loaders (synchronous, accept an `ArrayBuffer`, also used by Vitest): `src/data/landcover.js`
(`loadLandcover`), `src/data/buildings.js` (`loadBuildings`), `src/data/roads.js` (`loadRoads`); they
share a table-driven zlib inflater (`src/data/inflate.js`) and a PNG decoder (`src/data/png.js`) — the
landcover alpha channel carries data, so it must never go through a canvas (premultiplied alpha).

## Imagery (imagery.py)

* Sentinel-2 L2A COGs from `s3://sentinel-cogs` (MGRS **10SEG**, plus the **10SEH** sliver north of
  N 4 200 000 ≈ 37.945° with an 800 m feather in the tile overlap). Only relative orbit 113 covers the
  whole tile (orbit 013 stops at −122.56°).
* Dates (clear over the Bay, chosen from a contact sheet of every Jun–Nov 2025 scene): 2025-08-06,
  08-18, 08-31, 09-15, 09-20, 10-05, 10-10, 10-17, 10-20. Late summer / early autumn: golden grass,
  sun 40–65° high.
* Bands B04/B03/B02 (not TCI, which clips at 0.2 reflectance and burns out SFO concrete and roofs).
* Composite per 10 m pixel: SCL cloud/shadow/cirrus mask (dilated 20 m) → median → reject looks whose
  brightness deviates > max(0.012, 12 %) from the median (fog, haze, boats, glint, shadows) → mean of
  inliers. Over open water (SCL water in ≥ 30–70 % of looks, blended) the mean of the darkest 40 % of
  looks is used instead: clouds, haze, glint and boats are all brighter than clear water.
* Reprojection: exact inverse mapping local grid → lat/lon → UTM 10N (pyproj), cubic B-spline sampling.
  The base image is sampled at 10 m and 2×2 box-filtered (no aliasing). Verified against Overture
  coastline/roads/buildings to ≤ 1 px (`shots/data-qa-*.png`).
* Grade (`GRADE` in imagery.py): soft black point (residual path radiance 0.005/0.007/0.010), soft
  reflectance floor 0.004/0.008/0.011 (Sen2Cor over-corrects dark lagoons/reservoirs to ≤ 0, which
  would print as pure black), gain 3.15/3.0/2.82 (slightly warm), saturation ×1.38 in linear light,
  extended-Reinhard shoulder (white 1.6 → 1.0, keeps concrete and salt ponds from clipping), sRGB,
  S-curve ×1.15, unsharp mask 0.5 (0.35 on the 20 m base).
* Calm sea: open sea more than 300 m offshore is blended (up to 85 % at 1.4 km) towards a 150 m
  Gaussian blur of itself — removes compositing blotches and faint wakes, keeps surf and plumes.

## Landcover (landcover.py)

20 m grid identical to imagery-base. Polygons are rasterised 4×4 supersampled, so every channel is an
anti-aliased coverage fraction and the 0.5 iso-line of a bilinear lookup follows the shoreline to 1–2 m.

* R water: Overture `base/water` ocean polygon (the sea + the Bay, built from the OSM coastline, so
  SFO, Treasure Island, Mission Bay, OAK and all fill are land; it equals "not base/land" exactly) +
  inland water polygons (lakes, reservoirs, lagoons, river/canal areas, tidal channels, docks, salt
  ponds). Swimming pools, fountains and line features are ignored.
* G trees: ESA WorldCover 2021 class 10 (+95), renormalised over WorldCover's land share, × (1 − R).
* B built-up: max(WorldCover 50, 0.6 × Overture developed land use × (1 − trees)), × (1 − R).
* A grass/scrub/park: WorldCover 20/30/40/90 + Overture parks, golf, pitches, lawns, cemeteries,
  gardens (minus trees), × (1 − R). Bare ground / rock / sand has all four channels ≈ 0.
* `--hi` also writes `landcover-hi.png` (10 m over HI_BOUNDS, same channels, same grid as
  imagery-hi; `loadLandcover(bytes)` detects it by its size, or pass `{bounds: HI_BOUNDS}`).

## Buildings (buildings.py)

* Overture `buildings/building` (782 824 in the world box) + `building_part` (2 712).
* Kept: everything in the City & County of San Francisco (land) and on SFO/OAK property (Overture
  divisions + `infrastructure` airport polygons); elsewhere everything ≥ 12 m, ≥ 350 m² or named, plus
  a deterministic sample of houses (denser near SF) up to 262 000 footprints.
* Dropped: underground (`is_underground`, `level < 0`), `bridge_structure` (Bay Bridge towers,
  anchorage), Golden Gate tower parts (explicit zones), Sutro Tower, cranes, museum ships, placeholder
  outlines (< 0.5 m), footprints < 15 m² (parts < 4 m²), centroid outside WORLD_BOUNDS.
* Parts replace their building when they carry extra information (different heights or a
  `min_height`), e.g. Transamerica, 555 California, One Rincon Hill, Coit Tower; all parts inherit the
  parent's name.
* Heights: Overture height (OSM, LiDAR-derived in SF, Microsoft ML elsewhere) → `num_floors × 3.3 + 1`
  → heuristic by kind/area. Minima with deterministic per-building jitter: SF house-sized residential
  7.8–11 m (OSM gives a 6 m median in the Sunset), other SF buildings ≥ 5–7 m, suburban houses
  ≥ 4.2–6 m, sheds/garages ≥ 2.4 m.
* Kind: Overture subtype/class → land use polygon containing the centroid → airport property.
* Footprints: outer ring, simplified 0.5 m (SF/airports) or 1.0 m (elsewhere), collinear vertices
  removed, quantised 0.1 m, counter-clockwise seen from above (JSDoc in `src/data/buildings.js`).
* Roof colour: median of the graded imagery (hi inside HI_BOUNDS, else base) under the footprint
  (bilinear centroid sample for footprints smaller than a pixel), saturation ≤ 0.30 (greens ≤ 0.10:
  trees overhanging small roofs), luminance lifted to ≥ 0.30.

## Roads (roads.py)

Overture `transportation/segment`, subtype road: motorway…tertiary (+ links) over WORLD_BOUNDS,
residential/living_street/unclassified and service (no driveways/parking aisles) inside SF. Segments
are split wherever `road_flags` (bridge/tunnel/link) or `level_rules` change along them, pieces with
identical attributes are merged (`line_merge`) and simplified 1 m. Under construction / abandoned /
indoor pieces are dropped. Lanes are estimated per carriageway (width_rules / 3.5 m, else by class).

One-way (`oneway`, flags bits 3–4 of roads.bin — older readers ignore them, the layout stays v1):
Overture 2026-09 encodes car directionality as `access_restrictions` rules
`{access_type: 'denied', when: {heading: 'backward' | 'forward'}}` (30 942 backward / 64 forward rules
in the world box). A piece is one-way when an unconditional rule (no `during` / `using` / `recognized` /
`vehicle`, mode empty or a motor-vehicle mode) denies exactly one heading; bicycle/foot-only heading
rules are ignored. Segments are also split at the rules' `between` ranges. Pieces that are one-way
against their geometry are reversed and one-way groups use a directed `line_merge` (clipped lines are
re-oriented), so every one-way polyline runs along the traffic direction: the file holds 0/1 only
(7 343 one-way polylines; motorways, trunks and divided boulevards are one-way carriageway pairs).
Checked against Fell/Oak, Franklin/Gough, Pine/Bush and the Bay Bridge decks (upper westbound, lower
eastbound) in `src/data/data.test.js`; `quicklook.py roads` draws arrows on one-way polylines.

## Sources & licences

* Imagery: **Contains modified Copernicus Sentinel data 2025** (Copernicus open licence), via the
  Sentinel-2 COG archive on AWS (Element 84 / Sinergise).
* Landcover: **ESA WorldCover 10 m 2021 v200** — © ESA WorldCover project 2022 / Contains modified
  Copernicus Sentinel data (2021) processed by ESA WorldCover consortium — **CC-BY 4.0**.
* Water, land, land use, divisions, infrastructure, buildings, roads: **Overture Maps Foundation**,
  release 2026-09-23.1 — © OpenStreetMap contributors (**ODbL**), Microsoft ML Buildings (ODbL),
  Esri Community Maps and others; divisions/base themes under ODbL / CDLA Permissive 2.0 as noted by
  Overture. Attribution string for the credits screen:
  "© OpenStreetMap contributors, Overture Maps Foundation, ESA WorldCover (CC-BY 4.0), contains
  modified Copernicus Sentinel data 2025".
