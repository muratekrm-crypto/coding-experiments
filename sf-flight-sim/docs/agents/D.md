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
patterns. Night: lit windows by hour (`uLit`: offices empty out after 19 h, homes until midnight),
shops, crown lights on towers > 80 m, aviation lights (> 70 m, flashing), road light pools.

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
See the table at the end (updated with the final numbers).

## Known issues / notes
* Landmark buildings (Salesforce, Transamerica, ...) are drawn from data until agent E registers
  building exclusions for them; exclusions are read once at create() (landmarks init first).
* Building walls/roofs use the data colours; wall colours are rarely tagged → palettes per style.

## Requests to coordinator
* none yet
