# Agent D — City: buildings, roads, trees, night lights, piers (`src/world/city/`)

Status: **complete & integrated with the real data** (458 k buildings, 129 k roads, 250 k trees,
1 593 piers). Everything is built from `engine.data` in Web Workers and streamed with LOD.

## Architecture
| file | role |
|---|---|
| `index.js` | `create()` → system `engine.city`: workers, static layers, prebuild around the spawn, settings, stats |
| `config.js` | chunk/tile sizes, per-quality LOD radii, facade style ids |
| `source.js` | main-thread data prep: exclusion flags (`world.isBuildingExcluded`), landmark-bridge road skip, raster patches per job |
| `workers.js` | Blob-URL worker pool built from the stringified factories (works in dev and in the esbuild bundle; main-thread fallback) |
| `geom/core.js` | worker core: dataset + chunk indices, compact vertex writer, polygon helpers (DP simplify, OBB, inset, clip) |
| `geom/buildings.js` | extrusion, parapets, rooftop clutter (HVAC, bulkheads, water tanks), pitched roofs, parts, bridge structures, piers, skyline |
| `geom/roads.js` | draped road ribbons (sidewalks on urban streets), bridge decks, global street-lamp placement |
| `geom/earcut.js` | triangulation (earcut port) |
| `streamer.js` | quadtree streaming (4 km tiles → 1 km chunks), dithered cross-fades, budgeted mesh creation, disposal |
| `materials.js` | facade + road shaders (MeshStandardMaterial + onBeforeCompile), fade clones |
| `lights.js` | street lamps (one Points draw, 260 k lamps) + aviation obstruction lights |
| `trees.js` | instanced species models near the camera + Points impostors for all trees |
| `collide.js` | building collider provider (coverage grid, early-out by cell roof height) |

### LOD scheme (3-D camera distance to node box)
* **Skyline** (buildings ≥ 48 m, 639 of them): always resident, full detail, water-reflection layer 2.
* **Chunk LOD0** (1 km, < `near` = 1100 m on high): exact footprints, per-wall normals & window
  columns, parapets, rooftop clutter.
* **Chunk LOD1** (< 0.75 × `cityRadius`): simplified footprints (DP 1 m, small ones as OBB boxes),
  compact 20-byte vertex format with derivative flat shading, windows as floor bands.
* **Tile LOD2** (4 km, < 0.42 × `cityFarRadius`): every building as a box/simplified prism; major roads.
* **Tile LOD3** (< `cityFarRadius`): only buildings ≥ 15 m or ≥ 2500 m² (layer 2).
* Every swap is a simultaneous complementary **dithered cross-fade** (0.7 s); foundations are pushed
  down in the vertex shader proportionally to distance so buildings never float over the smoother
  far terrain LOD. Roads are pulled toward the camera in the vertex shader (log depth → no polygon
  offset): asphalt > sidewalks, higher classes over lower ones.

### Facades (per BCLASS → style)
SF row house (pastel palette, white window trim, garage doors), suburban house, apartments (+ shop
fronts), glass curtain wall (coated glass tints, mullions, spandrels, per-pane normal jitter for
broken reflections), masonry office, retail, industrial (corrugated, roll-up doors), civic,
parking (open bands), residential tower, SoMa brick, ribbon windows, concrete. Floor height from
`levels`; windows are box-filtered (no moiré), per-window random blinds/tints; ground-contact AO,
cornice + shadow line, weathering noise. Roofs: data roof colour + membrane/gravel/shingle/tile
patterns. Night (retuned after the coordinator's review): lit windows by hour (`uLit`: homes ~100 %
of their base 48–55 % at 21–22 h, offices fade 70 %→30 % from 19 h to 23 h), warm 2700–3000 K home
light, no distance averaging (sub-pixel lit cells alias into sparkle; far LOD uses pseudo columns
from world position), warm street-light spill on lower facades, crown lights on some towers
> 80 m, flashing aviation lights (> 70 m). Street lamps are placed deterministically
(spacing 32/38.4/48/51.2 m dividing the 1536 m along-wrap, phase/side/type hashes) and the road
shader reproduces the exact same placement, so light pools sit under each lamp sprite and fall
off between them (no continuous stripes). Lamp mix: ≈60 % warm-white 3000 K, 35 % sodium 2100 K,
5 % cool 4000 K (freeways sodium-heavy); far lamps keep a ≥ 1.7 px point with linear falloff →
a carpet of warm points at 5–20 km. Verified: `shots/D/night_28l.png`, `shots/D/night_downtown.png`.

## Public API (`engine.city`)
```js
engine.city.whenIdle(timeoutMs)   // Promise<stats>: streaming around the camera finished
engine.city.getStats()            // { visible:{calls,tris(k),lod0..3,roads,sky}, residentKTris, geoMB, jobs, jobMs, lamps, nearTrees, ... }
engine.city.prebuild(pos, ms)     // build around a position now
engine.city.group                 // THREE.Group 'city'
```
Registers `engine.world.addColliderProvider()` (sphere vs extruded footprints, roof/wall normal).
Settings honoured: `quality`, `cityRadius`, `cityFarRadius`, `treeDensity`, `lightsDensity`.
URL params: `cityDebug=1`, `cityWorkers=N`, `cityLod=near,city,far`, `cityPrebuild=ms`.

## How to test
```
node sandbox/D-nodetest.mjs        # builders on the real data: timings, vertex/triangle counts
node sandbox/D-collidetest.mjs     # collider sanity + query cost
node shots/D/mk.mjs t "x,y,z,lx,ly,lz@hour@name" ...   # writes shots/D/t.json steps
node tools/shot.mjs --url "/?autostart=1&test=1&only=terrain,water,city&time=15&spawn=downtown" --steps shots/D/t.json --w 960 --h 540
```
The steps call `await engine.city.whenIdle()` before each shot and return `getStats()`.

## Performance (measured)
Builders (Node, one thread, CPU shared with other agents — browser workers are similar):
| job | output | time |
|---|---|---|
| chunk LOD0, downtown (1 496 bldgs) | 151 k verts / 79 k tris | 107–230 ms |
| chunk LOD0, Sunset (2 558 bldgs) | 106 k / 58 k | 84–147 ms |
| chunk LOD1 | 19–43 k verts / 24–36 k tris | 12–45 ms |
| tile LOD2 (4 km, 25.7 k bldgs) / LOD3 | 211 k / 265 k tris · 2.6 k verts | 214–336 ms · 14–31 ms |
| roads, chunk (main classes) / tile (majors) | 7–11 k tris / 9.5 k tris | 45–126 ms / 13–33 ms |
| skyline (639 bldgs ≥ 48 m) · street lamps | 103 k verts · 259 674 lamps | 53–70 ms · 132 ms |
| collider grid · query | 125 m cells | 124 ms · ≈1 µs at 30 m AGL, 0.1 µs at 800 m |

Browser (headless SwiftShader, 960×540, quality high; `getStats().visible` = frustum-culled):
| view | draw calls | visible tris | resident tris | geometry |
|---|---|---|---|---|
| FiDi 330 m | 62 | 0.85 M | 3.3 M | 143 MB |
| Mission 175 m | 103 | 1.18 M | 4.2 M | 200 MB |
| SoMa/Mission 650 m (before road split) | 122 | 2.4 M | 5.0 M | 206 MB |
| Twin Peaks → downtown (before road split) | 147 | 2.0 M | 4.9 M | 201 MB |
| Golden Gate Park 175 m | 55 | 0.90 M | 5.0 M | 201 MB |
| whole city 3000 m | 77 | 1.37 M | 2.0 M | 172 MB |
| full app, SFO 01R spawn | 97 | 0.61 M | 2.3 M | 70 MB |
Prebuild around the spawn during loading: 3.0–3.7 s (2 workers). `update()` main-thread cost:
0.76 ms in the full app under SwiftShader (the city itself does no per-frame allocation; geometry
work is in workers; ≤ 3 meshes / 8 MB of uploads per frame). Estimated M1 cost ≈ 2.5–4 ms at
~1–1.4 M visible triangles; knobs: `cityRadius` (chunk split at 0.75×), `cityFarRadius`, quality.

Screenshots (`shots/D/`): `fidi_day2.png`, `fidi_night.png`, `soma_day.png`, `sunset_day.png`,
`twinpeaks_day.png`, `marina_day.png`, `mission150_day.png`, `ggpark150.png`, `pier39_day.png`,
`city3000_day.png`, `city3000_night.png`, `sfo_to_city.png`, `full_default.png` (all modules).

## Known issues / notes
* Exclusions are read once at `create()` (landmarks/airport init first; full app: 156 buildings
  excluded). In `only=terrain,water,city` runs landmark buildings (Salesforce, Transamerica, the
  Golden Gate tower footprints) come from the data. Bridge-flagged roads within 70 m of the
  `landmarks.bridges.*.deck` polylines are skipped (drawn by E).
* Window columns only in LOD0 (< 1.1 km); farther away windows are filtered to floor bands/means.
* Night wall brightness is set by the lighting/exposure (C1); the city only adds emission.
* Paths/alleys/driveways (service, footway, track, parking aisles) are drawn only in LOD0 chunks.
* Geometry memory 70–210 MB at `high`; `medium`/`low` shrink radii. Web Workers come from Blob
  URLs; if a CSP forbids them the builders run on the main thread (works, with hitches).
* Screenshot runs are slow (SwiftShader): a 4-view session takes ~10–15 min.

## Requests to coordinator
* None blocking. E/F: keep registering `addBuildingExclusion` for every data building you replace
  (terminals, landmark towers) before the city is created — the city honours them at create().
