# Data pipeline (Overture Maps → public/data)

Builds the static data files the simulator loads from `public/data/`:

| output | script | loader | contents |
|---|---|---|---|
| `landcover.png` + `.json` | `build_landcover.py` | `src/data/landcover.js` | 2048 × 2388 RGBA raster over `WORLD_BOUNDS` (R water, G vegetation, B urban, A 255). Row 0 is the north edge. |
| `buildings.bin` + `.json` | `build_buildings.py` | `src/data/buildings.js` | 250k footprints and heights: all of San Francisco, SFO and OAK, plus the most prominent buildings elsewhere |
| `roads.bin` + `.json` | `build_roads.py` | `src/data/roads.js` | motorway to tertiary roads everywhere, and residential streets in SF. Includes bridge, tunnel and ramp flags. |

Source: [Overture Maps](https://overturemaps.org) release `2026-09-23.1` (`OVERTURE_RELEASE` env var),
read straight from the public S3 bucket with pyarrow. Data: OSM (ODbL), ESA WorldCover (CC-BY) and others.
Please keep the attribution.

## Regenerate

```bash
pip install pyarrow shapely pillow numpy        # python >= 3.10
python3 tools/data/build_landcover.py            # ~1 min (uses the building/road caches when present)
python3 tools/data/build_buildings.py            # ~40 s, prints the tallest buildings
python3 tools/data/build_roads.py                # ~5 s
python3 tools/data/quicklook.py                  # shots/data-*.png renders of the published files
npx vitest run src/data                          # sanity tests on the published files
```

On the first run, `overture.py` does the following:

1. It reads the parquet **footer** of every file in each theme/type it needs. That is about 1,300 small reads, cached in `.cache/overture/footers/`.
2. It uses the row-group statistics of the `bbox.xmin/xmax/ymin/ymax` columns to pick only the row groups that intersect `WORLD_LATLON`. The files are spatially sorted, so for buildings this is 56 of about 65,000 row groups.
3. It fetches those row groups in parallel threads and caches the rows that intersect the bbox in `.cache/overture/<name>.parquet`.

It never downloads whole files; the buildings theme alone is about 277 GB. Later runs work offline from the cache. Delete `.cache/overture/` to refetch. The network must allow S3 (`overturemaps-us-west-2`, anonymous). `HTTPS_PROXY` is honoured.

## Conventions

The local frame is identical to `src/core/geo.js`: metres, +X east, +Z south, origin SFO, equirectangular.
`overture.py` holds the Python copy of the constants. If `geo.js` ever changes, update it there too.

- **landcover.png**: pixel `(i, j)` covers `x ∈ [minX + i·dx, minX + (i+1)·dx]` and `z ∈ [minZ + j·dz, …]`. This is the GPU texture convention: stretch the image over the bounds with v = 0 at the north edge.
  - Water is the Overture `ocean` polygon, which already excludes all land (including islands), plus lakes, reservoirs, ponds, rivers, salt ponds and golf water hazards. Culverted water (`level < 0`) is skipped.
  - Vegetation comes from OSM land-use and land-cover polygons, with ESA WorldCover as the background.
  - Urban comes from land use, airport aprons, parking and piers, plus building-coverage and road density.
  - All polygons are rasterised at 4× supersampling and box-filtered, which gives soft edges.
- **buildings.bin**: only the outer ring of each footprint is kept (holes are dropped), with no closing duplicate. Each ring is counter-clockwise seen from above, so its signed area in (x, z) is negative. The outward wall normal of edge i→i+1 is `normalize(-dz, dx)`.
  - Footprints are simplified at 0.6 m and quantised to 0.2 m. Slivers under 15 m² are dropped.
  - Heights come from Overture `height` (about 90%), then `num_floors × 3.3 m`, then a heuristic by kind, area and region with deterministic jitter.
  - Dropped: bridge structures (the landmark bridges are modelled separately), Sutro Tower, slender unnamed towers such as crane legs, and underground buildings.
  - Buildings are sorted by 1 km tile, then by Morton order inside each tile.
- **roads.bin**: Overture segments are split wherever the `road_flags` / `level_rules` linear references change. The pieces are merged into long polylines per (class, bridge, tunnel, link, level, name) and simplified at 1 m.

The binary layouts are documented in the docstrings of `build_buildings.py` and `build_roads.py`.

## Tuning knobs

- `build_buildings.py`:
  - `MAX_COUNT` (250k) and the 12 MB file limit.
  - `PROX_BOOST` / `PROX_RANGE`: extra weight for buildings near SF and SFO, so Daly City, South San Francisco and San Bruno are denser than the far suburbs.
  - `COMPRESS`: zlib payload. The loader supports it, but it is off because the file is already about 7 MB.
- `build_roads.py`: `SF_ONLY` controls which classes are limited to San Francisco. Set it to `set()` to include residential streets everywhere, which adds about 1.5 MB.
- `build_landcover.py`: the value tables `WATER_POLY`, `LAND_VEG`, `LANDUSE_VEG`, `LANDUSE_URBAN`, `INFRA_URBAN` and `ROAD_URBAN`.
