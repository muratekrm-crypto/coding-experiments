# Data pipelines (`tools/data/`)

Real-world datasets for SF Flight Sim, written to `public/data/` and loaded at runtime through the
loaders in `src/data/` (always via `ctx.data.*`, never a bare fetch).

| output | script | contents |
|--------|--------|----------|
| `landcover.png` / `.json` | `landcover.py` | RGBA fractions over WORLD_BOUNDS @ 20 m (2428 x 2830) |
| `landcover-hi.png` / `.json` | `landcover.py` | same over HI_BOUNDS @ 10 m (1677 x 2886) |
| `roads.bin` / `.json` | `roads.py` | ~44 k road polylines with class / bridge / tunnel / link / level / lanes / one-way / name |
| `imagery-base.jpg`, `imagery-hi.jpg`, `imagery.json` | `imagery.py` (+ `sentinel.py`) | Sentinel-2 true colour, WORLD @ 20 m and HI @ 10 m |
| `buildings.bin` / `.json` | `buildings.py` | 255 k footprints with height, kind, roof colour, name |
| `shots/data-*.png`, `shots/imagery-*.png` | `quicklook.py`, `imagery.py --preview` | alignment overlays + crops (not shipped) |

Run everything (re-runnable; raw downloads are cached in `.cache/data/`):

```sh
tools/data/build_all.sh            # landcover -> roads -> imagery -> buildings -> quicklook
python3 tools/data/imagery.py --dry --rebuild   # iterate on compositing/grading: previews only
npx vitest run src/data            # tests read the real files from public/data
```

Order matters: imagery uses the land-cover water mask (water clean-up, grading) and roads.bin
(bridges painted out); buildings sample their roof colours from the imagery. Python 3.11 with
`numpy scipy shapely>=2 pyarrow rasterio pyproj pillow affine` (all from PyPI).

## Shared helpers

- `common.py` — the local projection (identical to `src/core/geo.js`, see `tools/README.md`), the
  WORLD / HI boxes, `Grid` (north-up raster: row 0 = north edge = minZ, column 0 = west edge = minX,
  pixel centres at +0.5), atomic writes (pollers never see half files), deterministic hashing.
- `overture.py` — Overture Maps via **pyarrow only**: lists the release's parquet files on
  `s3://overturemaps-us-west-2/release/2026-09-23.1/`, reads only the FOOTERS, keeps the row groups
  whose `bbox` statistics intersect the world box and fetches just those row groups / columns
  (cached per row group under `.cache/data/overture_<release>/`).
- `sentinel.py` — Sentinel-2 L2A COGs from the public `sentinel-cogs` bucket: S3 ListObjectsV2
  listing per MGRS square/month, STAC JSON metadata (cached in `.cache/data/s2meta/`), rasterio
  windowed range reads (`AWS_NO_SIGN_REQUEST=YES`) of B02/B03/B04 (10 m) + SCL (20 m).
- `binio.py` — LEB128 varints, zigzag, 4-byte aligned section writer; `decode.py` — Python
  decoders of the two binary files (used by quick-looks and the imagery bridge mask).

Network: HTTPS goes through the agent proxy; `common.ensure_ca_env()` points curl/GDAL/requests at
`/root/.ccr/ca-bundle.crt` (never disable TLS verification).

## Imagery (`imagery.py`)

1. Clear Aug-Oct 2025 acquisitions (scene `eo:cloud_cover` <= 30 %, full Bay coverage) of MGRS
   10SEG plus the 10SEH north sliver: 11 dates, mosaicked per date in UTM 10N at 10 m.
2. Per-pixel robust composite: samples flagged by the L2A scene classification as cloud / cirrus /
   cloud shadow / saturated are dropped; a low-percentile brightness reference is taken (40 % on
   land, 15 % on water - haze, fog veils, glint, whitecaps only ever brighten water) and the samples
   within a tolerance band around it are averaged. A second, water-only composite is blended in
   wherever the land cover says water.
3. Exact reprojection onto the local grid: every output pixel centre -> lat/lon (geo.js inverse)
   -> UTM (pyproj) -> cubic spline sample. Base = 10 m grid box-filtered to 20 m.
4. Open-water clean-up: bridge decks/towers/shadows of the bridges the landmarks system models in
   3D (Golden Gate, Bay Bridge, San Mateo-Hayward, Richmond-San Rafael, Dumbarton; listed in
   `imagery.json.bridgesRemoved`) and
   per-pixel anomalies > 150 m offshore (boats, wakes) are in-painted from the surrounding water;
   multi-scale damping with distance from shore removes composite blotches while keeping surf,
   shoals and plumes.
5. Grade for a plane-window look: soft dehaze (toe, so dark water keeps its hue), exposure, warm
   white balance, soft highlight shoulder (no TCI clipping), mild contrast/saturation; dry grass
   (land-cover grass) gets a gentle golden shift, water a slightly bluer tint. JPEG q90.

Alignment: `quicklook.py` measures the best pixel shift between the raw composite's dark water and
the land-cover coastline in several windows: all 0 px (Alcatraz +-1 px).

## Land cover (`landcover.py`)

Each channel is a 0..255 coverage FRACTION (4 x 4 supersampled rasterisation), with G + B + A <= 1 - R:

- **R water** - sea = complement of Overture `base/land` (OSM coastline landmass + islands: SFO and
  all Bay fill are land) + inland water (`base/water` lakes, ponds, reservoirs, rivers, salt ponds,
  docks; covered reservoirs skipped); pier / breakwater AREAS (`base/infrastructure`) are land.
- **G tree** - ESA WorldCover 10 m 2021 v200 class 10.
- **B built-up** - WorldCover class 50, max'd with Overture developed land use.
- **A grass / shrub / park / golf** - WorldCover 20/30/40/90 + Overture parks, golf, pitches, cemeteries.

The PNG also embeds its metadata JSON in a `tEXt` chunk `sfsim`. Alpha carries data: decode the PNG
with `src/data/png.js` (a 2D canvas would premultiply it away).

## Buildings (`buildings.py`) - `buildings.bin`

Selection: every building in the City & County of San Francisco (Overture `divisions` county land
polygon) and at SFO / OAK (aerodrome polygons); elsewhere all buildings >= 15 m tall plus the
largest footprints up to 255 k buildings. Excluded: underground / negative level, bridge / crane /
tower classes, Sutro Tower, the Hunters Point gantry crane, moored museum ships, explicit heights
< 1 m (bridge-pier caps), slivers < 15 m2. Outer rings only (holes dropped, multipolygons split),
Douglas-Peucker 0.8 m, quantised to 0.25 m, sorted along a Morton curve.
Heights: Overture `height` (92 %), else `num_floors` x 3.3 + 1, else a kind/area heuristic; SF
houses get an 8-12 m minimum (OSM eave heights) with deterministic per-building jitter. Kinds from
Overture class/subtype, else the containing land use. Roof colour: 60th-percentile-by-luminance of
16 imagery samples inside the footprint, saturation-capped.

Layout (little endian; all sections 4-byte aligned; varints = unsigned LEB128, signed = zigzag):

| offset | type | field |
|--------|------|-------|
| 0 | char[4] | `SFBL` |
| 4 | u32 | version (1) |
| 8 | u32 | count |
| 12 | u32 | vertex count |
| 16 | f32 | quantum (0.25 m) |
| 20 | f32 | height scale (0.1 m) |
| 24 | u32 | named building count |
| 28..59 | u32 x 8 | section offsets: height, kind, roof, id, minHeight, lengths, coords, names |
| 60 | u32 | file length |

Sections: `height` u16[count] (x scale); `kind` u8[count] (0 generic, 1 residential, 2 commercial,
3 industrial, 4 civic, 5 transport/airport, 6 other); `roof` u8[count x 3] sRGB; `id` u32[count]
(FNV-1a of the Overture GERS id); `minHeight` varint n + n x (index delta, value); `lengths` varint
[count] (ring vertex count, no closing duplicate); `coords` zigzag varints in quanta - per building
the first vertex as a delta from the previous building's first vertex, then vertex-to-vertex deltas;
`names` varint n + n x (varint index delta, varint byte length, UTF-8).

Winding: every ring is counter-clockwise in a north-up map view, i.e. the x/z shoelace sum
`sum(x[i] z[i+1] - x[i+1] z[i]) / 2 < 0`; the outward normal of edge i -> i+1 is `(-dz, dx) / len`.

## Roads (`roads.py`) - `roads.bin`

Overture `transportation/segment` (subtype road): motorway, trunk, primary, secondary, tertiary
everywhere in the world box; residential / living_street / unclassified and main service roads
(no driveways / parking aisles) inside San Francisco. Segments are split where Overture's linearly
referenced bridge / tunnel / level / one-way rules change. One-way from `access_restrictions`
(`denied` for motor vehicles heading `backward` -> 1 = travel along the polyline; `forward` -> 2).
Lanes: Overture has no lane counts -> `width_rules` / 3.5 m when present, else a class heuristic.
Simplified 0.5 m, quantised to 0.25 m on a global grid (connected pieces share exact end points).

Header: `SFRD`, u32 version (1), u32 count, u32 vertex count, f32 quantum, then u32 x 8 offsets:
`cls` u8[count]; `flags` u8[count] (bit 0 bridge, 1 tunnel, 2 link, bits 3-4 one-way); `level`
i8[count]; `lanes` u8[count]; `lengths` varint[count]; `coords` (as buildings); `nameIds`
varint[count] (0 = unnamed, k = table[k - 1]); `nameTable` varint n + n x (index delta, length, UTF-8).

## Sources and licences

- **Sentinel-2 L2A** (ESA Copernicus), via the public `sentinel-cogs` bucket (Element 84).
  Attribution: "Contains modified Copernicus Sentinel data 2025".
- **ESA WorldCover 10 m 2021 v200** - CC-BY 4.0. "(c) ESA WorldCover project 2021 / Contains
  modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium".
- **Overture Maps Foundation**, release 2026-09-23.1 - base, buildings, transportation and
  divisions themes: ODbL 1.0 (includes (c) OpenStreetMap contributors); some building footprints
  originate from CDLA-Permissive-2.0 sources (Microsoft / Google / Esri) as conflated by Overture.
  Attribution: "(c) OpenStreetMap contributors, Overture Maps Foundation".
