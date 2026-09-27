# Agent A — Data pipeline (`tools/data/`, `data/`, `src/data/`)

Status: **all stages delivered** — manifest, terrain inner/outer, waterSdf inner/outer, landclass
inner/outer, imagery inner/outer, buildings, roads, trees, features (airport, landmarks, piers, places),
loader + samplers. 12 files, **34.2 MB** total, every file < 11 MB. Browser load+decode ≈ 3 s (SwiftShader).

## Runtime API (`src/data/index.js`)
`loadWorldData(engine, onProgress(fraction, label))` → `engine.data` exactly as ARCHITECTURE.md §7.
Reads `data/manifest.json`, fetches every file listed in `manifest.files` in parallel (byte progress),
decodes, returns the object. A missing/broken file only removes its field (console.warn once). No
manifest → returns `null`. `?data=0` skips loading. Enums: `src/data/enums.js` (`LANDCLASS, ROAD,
BCLASS, ROOF, TREE, BFLAG, RFLAG`, re-exported from `src/data/index.js`).
CPU samplers: `data.sampleHeight(x,z)` (bilinear; inner → outer → 0), `data.sampleSdf(x,z)` (m, + land;
beyond outer −10000), `data.sampleClass(x,z)` (nearest texel; beyond outer WATER).
Also exported: `buildGrid(cx, cz, count, {cellSize, cols, rows, minX, minZ})`.

## Conventions
* Projection = `src/core/geo.js` (constants repeated in the manifest). Rasters texel-center, row 0 = North.
* inner = x,z ∈ [−18000, 18000] (4096², 8.789 m texels); outer = x,z ∈ [−64000, 64000] (2048², 62.5 m).
* Heights: m above sea level (DEM vertical datum NAVD88 ≈ MSL within ~1 m; water plane y = 0).

## Terrain / coastline semantics (hydro-flattening)
* Water = Overture sea (coastline-derived `ocean` polygons) ∪ inland water polygons (lakes, ponds,
  reservoirs (not covered), lagoons, rivers/canals (polygons), docks, salt ponds; ≥ 900 m²).
* `waterSdf`: exact distance (shapely) within 100 m of the coast (inner; 250 m outer), EDT beyond;
  inner clamped to ±3000 m (0.1 m units), outer ±30 km (1 m units). Sign preserved for tiny values.
* Water texels: bathymetry (smoothed, σ≈40 m) clamped ≤ −1 m, shelf ≥ 1–2.5 m deep near shore.
  Land texels ≥ 0.3 m (rising to ≥ 1.2 m 20 m inland). Coast texels (3×3 neighbourhood with both
  signs) are set to `h = k·sdf` (k = 0.15 inner, 0.03 outer) ⇒ bilinear terrain crosses y = 0 exactly
  where the bilinear SDF crosses 0. Bridge decks / DEM junk over water are removed by the clamp.
* Airports (Overture aeroway runway/taxiway/taxilane/stopway lines buffered by width, aprons): paved
  area flattened to one elevation, 120 m smoothstep blend (land only): **SFO 3.0 m**, **OAK 2.5 m**
  (DEM median 2.66/1.93 m raised toward the published field elevations 13 ft / 9 ft).
* `SALT_POND` landclass texels are water (sdf < 0); B should treat them as (coloured) water.

## Files (data/) and formats
| file | content | size |
|---|---|---|
| manifest.json | version, origin, constants, bounds, `files{key:{path,bytes,label,...}}`, sources | 2 KB |
| terrain_inner.bin / terrain_outer.bin | raster med16, 0.1 m units | 4.7 / 2.7 MB |
| sdf_inner.bin / sdf_outer.bin | raster med16, 0.1 m / 1 m units (precision 0.1 m < 60 m from coast, coarser far away) | 2.7 / 1.3 MB |
| landclass_inner.bin / landclass_outer.bin | raster u8 | 0.3 / 0.3 MB |
| imagery_inner.jpg / imagery_outer.jpg | 4096² JPEG q88, inner / outer bounds (outer ≈ 31 m/px) | 3.4 / 3.6 MB |
| buildings.bin | table, 458 375 buildings, 3.76 M vertices | 10.0 MB |
| roads.bin | table, 129 264 roads (road + rail), 1.07 M points | 3.5 MB |
| trees.bin | table, 250 000 trees | 1.2 MB |
| features.json | airport, landmarks, piers (1593), places (1310) | 0.5 MB |

Imagery: Sentinel-2 L2A B04/B03/B02 (16-bit reflectance, no TCI clipping), per-pixel **median of
3 clean September scenes** (2019-09-12, 2019-09-17, 2022-09-06; tiles 10SEG/SEH/SFG/SFH/SDG/SDH),
bicubic resampling (inner, 10 m source) / 2×2 supersampling from the 20 m overview (outer); graded
in linear light (mild dehaze, gain 3.1, warm WB, saturation 1.22, soft shoulder, slight S-curve,
sRGB) + light unsharp mask (inner). Water pixels blended toward calm deep colours (ocean blue-grey,
bay slightly greener), open water > 1.5 km offshore uniform (hides scene seams).

Container (`tools/data/codec.py` ↔ `src/data/codec.js`): `'SFD1' | u32 headerLen | JSON header |
zlib chunks`. Rasters: `med16` = int16, LOCO-I median-edge predictor, zigzag, low/high byte planes,
zlib per 1024-row band (inflated with native `DecompressionStream`). Tables: per-column zlib chunks,
codecs `raw`/`varint`/`uvarint`/`dvarint` (delta+zigzag LEB128) with optional `scale`.

### Vector data
* `buildings.bin` (table): all Overture buildings in inner (outlines, or their `building_part`s when the
  parts cover ≥ 80 % of the outline; uncovered remainder kept as extra pieces), simplified 0.3 m,
  < 12 m² dropped, deduped, **rings wound with positive signed area Σ(x_i·z_{i+1} − x_{i+1}·z_i)**,
  no closing duplicate. Sorted by 250 m grid cell. Heights: `height` tag → `num_floors`×3.2 →
  deterministic estimate by class/area (hash of id). `height` = top incl. roof above `baseY`;
  `roofHeight` tagged or estimated for pitched shapes; untagged small houses get deterministic
  gabled/hipped roofs (15 % inside SF, 70 % outside). `baseY` = min terrain under the ring.
  `roofColor`: tagged, else imagery sample normalised toward a class palette (6-bit). `wallColor`
  only when tagged (else 0,0,0). `flags`: REAL_HEIGHT (height or floors tagged), PART,
  NAMED_LANDMARK (notable names), AIRPORT (inside the SFO boundary). `names`: notable only.
  Loader derives `ringStart, cx, cz, radius, grid`.
* `roads.bin` (table): Overture road + rail segments (no sidewalks/crosswalks), split at the
  linear-referenced `between` ranges of bridge/tunnel/level rules, densified to ≤ 30 m.
  `pts.y`: terrain; tunnels: terrain (flag TUNNEL); bridges: Golden Gate / Bay Bridge pieces take the
  landmark deck profile (`landmarks.bridges.*.deck`, lower Bay Bridge deck −9 m); other bridges:
  connected bridge components interpolated between their ground anchors, ≥ 6 m × level above
  terrain/water, smoothed. Extra column `level` (Overture level). Width = `width_rules` or class
  default; `lanes` = class default (Overture has no lane counts). ONEWAY only for motorways/links.
* `trees.bin` (table x,y,z,height,type): OSM tree points/rows (species from genus tags), palms on
  The Embarcadero & Dolores St, generated trees in FOREST texels (dense in SF: 1/75 m², sparse
  outside: 1/450 m²) and scattered on SF grass; not inside buildings/on roads/water; species mix by
  area (Mt Sutro eucalyptus, Presidio/GG Park cypress-pine-eucalyptus, else broadleaf); cap 250k.
* `features.json`: `{ airport, landmarks, piers, places }` exactly as §7 plus extras:
  airport runways (ends at the physical runway end; `displaced` from OSM displaced-threshold ways),
  taxiways (`kind` taxiway|taxilane), aprons, gates (`x,z` on the terminal outline, `heading` = nose
  toward the building, `standX/standZ` 38 m out), tower, windsocks (derived: 300 m past threshold,
  100 m left), stopways, terminals, boundary. landmarks.bridges.{goldenGate,bayBridgeWest,
  bayBridgeEast}: `deck` [[x,y,z]] every 20 m, `shore` (first/last coastline crossing), `shoreAll`,
  `length`, `heading`; features: {name,x,y(ground),z,footprint,height,id,building(index in buildings)}.

## Rebuild
```
pip install numpy pyarrow pandas pillow shapely pyproj tifffile imagecodecs scipy requests opencv-python-headless numba
python3 tools/data/build.py --all          # everything (restartable; skips existing outputs)
python3 tools/data/build.py terrain --force
python3 tools/data/build.py check          # stats + sanity checks + debug images in shots/A/
```
Raw downloads are cached in `tools/data/.cache/` (gitignored): terrarium tiles, Overture
bbox extracts (row groups selected by bbox statistics, HTTP range requests), Sentinel-2 windows.

## Validation
`python3 tools/data/build.py check` → **28/28 OK** (results in `shots/A/check.json`):
Twin Peaks 280 m, Mt Davidson 284 m, Mt Sutro 278 m, San Bruno Mtn 390 m, Pacific −11 m, Bay −13 m,
Golden Gate strait −98 m, SFO runways 3.0 m, Golden Gate anchorages / Alcatraz / Treasure Island on
land, Lake Merced water; runways (from OSM geometry incl. displaced-threshold ways):
10L/28R 3616 m (FAA 11 870 ft = 3618), 10R/28L 3463 m (11 381 ft = 3469), 01R/19L 2633 m (2637),
01L/19R 2343 m (2332); true headings 117.84°/297.84° and 27.8°/207.8°. NB: the task brief had the
10L/10R lengths swapped — the data matches FAA/Wikipedia. Transamerica 260 m, Salesforce 326 m;
SF (city box) 163 011 buildings; trees ≤ 250k. Golden Gate deck: 2949 m, 67 m at mid-span, both
coast crossings found; Bay Bridge west 3315 m (upper deck ≈ 57–59.5 m, lower −9 m), east 3757 m.
Browser: `node tools/shot.mjs --url "/?autostart=1&test=1&only=terrain" --eval "return engine.data.loadSeconds"`
→ all 16 keys present, load+decode 2.8 s. Debug images (`shots/A/`): `hillshade_inner|outer.png`
(hillshade + coastline), `landclass_inner|outer.png`, `imagery_inner|outer_preview.jpg`,
`overlay_downtown|sfo|goldengate.png` (imagery + building outlines + roads: alignment is exact).

## Known issues / limitations
* Imagery is 10 m Sentinel-2 (soft up close; B should add landclass-driven detail). Hills are
  September-golden (realistic for the season). Hill shading from the ~10:45 local sun is baked in.
* Buildings: outer rings only (courtyards filled); 78 % have real heights, the rest are estimates.
  Wall colours only where tagged (rare). Roof colours from 10 m imagery are approximate.
* Roads: Overture has no lane counts / oneway flags here → class defaults; ONEWAY only motorways.
  Generic bridge decks are interpolated (good for overpasses/viaducts, approximate for long spans).
* Piers: SF's big Embarcadero piers are inside the OSM coastline (terrain = land ~1–3 m), so
  `data.piers` contains only decks that are ≥ 30 % over water in our SDF (marinas, small piers).
* Heights are DEM (NAVD88) ≈ MSL within ~1 m; airports flattened (SFO 3.0 m, OAK 2.5 m).
* Places include Overture microhoods (many small labels) — filter by `kind` for the map.
* `landmarks.features.*.building` indexes `buildings` (−1 for islands / Sutro Tower).

## Requests to coordinator
* Commit `data/` (34 MB, 12 files) and `tools/data/*.py`; `tools/data/.cache/` (4.4 GB) stays ignored.
* The camera module (H) threw `updateChase ... reading 'position'` in `only=terrain` runs — not A's.
