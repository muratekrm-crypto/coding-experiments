# D — city (buildings, trees, night lights)

Status: **working (v1)** — streamed LOD buildings from A2's tiles with procedural PBR facades, orthophoto roofs,
parametric roof shapes, elevated road decks with pillars, night windows / street lights / ground light pools /
obstruction lights, instanced trees (A2 LiDAR trees when present, otherwise procedural fill from A1's canopy mask),
building colliders. Not done: piers/wharves, A2 roof meshes (see Known issues).

## Files (all owned by D)
```
src/world/city/index.js      engine.city system: LOD quadtree, streaming, dithered transitions, lights, trees, stats
src/world/city/builder.js    self-contained geometry builder (walls, roofs, party walls, OBB boxes, lights, tree fill)
src/world/city/workers.js    Blob worker pool running builder.js (stringified) + main-thread fallback
src/world/city/materials.js  facade/roof shader (MeshStandardMaterial patch), light sprites, instanced tree material
src/world/city/colliders.js  building collider provider (per-tile spatial hash)
src/world/city/earcut.js     earcut (mapbox, ISC) wrapped in a factory so it can be stringified into the worker
tools/D/stats.mjs            data statistics around a point (node)            tools/D/colors.mjs  colour histograms
tools/D/test_builder.mjs     builder smoke test on real A2 tiles (node)       tools/D/shot.sh     screenshot helper
```

## API (`engine.city`)
```js
city.stats          // { nodes, shown, tris, drawCalls, trees, nearTrees, lights, builds, buildMs, pending, cpuMs, workers }
await city.waitIdle(ms)   // true when every wanted node is built + faded in (tests: after terrain.waitIdle)
city.rebuild()      // drop all nodes (settings changes call it)
city.setVisible(on)
city.group          // THREE.Group 'city' (node meshes are children)
```
Registered with the world: `engine.world.addColliderProvider(fn)` (sphere vs extruded footprints, returns
`{name, depth, normal, point}`; building names from A2 when known). Buildings whose vertex centroid is inside
`engine.world.isBuildingExcluded` zones (E/F) are skipped (render + collisions); the exclusion list is re-read
whenever its length changes, so E/F must register exclusions **before** the city streams (boot order does this).

## LOD / streaming
Quadtree over A2's 1024 m L7 tile grid (distance = 3D distance from the camera to the node square incl. altitude;
R = `cityRadius`, F = `cityFarRadius`):
| tier | node | used when | content |
|---|---|---|---|
| near | 1 tile | d < R/2 | every building (A2 lod 0–3): footprint walls (holes too), parametric roofs, party-wall culling (row houses: shared walls dropped or cut to the neighbour's height → no z-fighting), elevated road decks + pillars, trees, lights + ground light pools, casts shadows |
| near2 | 1 tile | R/2 ≤ d < R | lod 0–1 footprints, lod 2 houses as oriented boxes (same facade shader), lod 3 sheds dropped; decks, trees, lights |
| mid | 2×2 tiles | R ≤ d < 2R | lod 0–1 footprints (flat roofs), lod 2 ≥ 8 m as boxes, lights |
| far | 4×4 tiles | 2R ≤ d < F | lod 0 footprints + lod 1 boxes, lights |
Beyond F nothing (T's night carpet starts at 0.85 F). A2 sorts buildings by LOD class, so mid/far requests send only
a prefix of the arrays. Footprints are simplified (collinear vertices, 0.3 / 0.5 / 0.9 m).
* Nodes are built in 2 Web Workers (Blob URL from the stringified builder; if `Worker`/Blob URLs are blocked the
  same builder runs on the main thread, one node per frame). Tile decoding is A2's `loadTile` (main thread).
* New nodes fade in with a screen-space dither (0.8 s); replaced nodes fade out with the **complementary** dither
  (no double surfaces, no holes). A coarse node is only replaced once all its replacements are built.
* One merged mesh per node (walls + roofs + decks share one material → 1 draw call), one `THREE.Points` for its
  lights and one instanced quad mesh for light pools (both only at night), one instanced far-tree mesh per
  near/near2 tile + one global instanced near-tree mesh.
* Tall nodes (any building ≥ 60 m) are also on camera layer 1 (T's planar water reflections).

## Vertex format (builder → GPU, 39 B/vertex)
`position` f32×3 (node-relative) · `normal` i8×3 normalized · `aWall` f32×4 (u along the wall edge m, h above the
building ground m, wall top m, edge length m) · `aPrm` u8×4 (floor height×16, A2 facadeStyle, kind 0 wall / 1 roof
/ 2 blank party wall, flags) · `aCol` u8×4 (A2 wall or roof colour sRGB, per-building seed). Index u16/u32.
CPU copies are released after the GPU upload.

## Shading
* `MeshStandardMaterial` + `onBeforeCompile` → R's sun, cascaded shadows, cloud shadows, sky SH and
  `scene.environment` reflections for free; per-node material instances share one program (`customProgramCacheKey`).
* Facade (world-space, no UVs): each wall edge gets an integer number of window bays (style bay width), floors from
  A2 levels (else style default); box-filtered window pulses (analytic AA, fades to the average when a bay is below a
  pixel → no moiré), style table (18 A2 styles: bay/window proportions, glassiness, ground floor type
  storefront/garage/lobby, siding/brick/panels/corrugated/stone patterns, white trim, cornice, lit-window share).
  Glass: dark dielectric (Fresnel sky reflections) for punched windows, tinted semi-metallic curtain walls with
  per-panel normal jitter (broken reflections); weathering streaks, grime at the base, blinds, lintel shadows.
* Roofs: `engine.terrain.groundTexture.groundAlbedo(worldXZ)` (orthophoto) blended with A2's roof colour (towers
  > 30–80 m fade to A2 colour because of imagery lean) + gravel noise + rooftop boxes on big flat roofs.
* Night (`env.nightFactor`): windows lit per room (share by local time: 58 % at 19:30 → 12 % at 04:00; warm /
  neutral / cool), 0.16 HDR (R's table), storefronts ×3, parking decks cool white, faint warm street-level bounce on
  walls. Street lights: A2 points (sodium 30 % / warm LED / cool LED), HDR 2.6, size-clamped sprites with energy
  scaling (floored so the far grid still glitters), fade in with nightFactor 0.12→0.55. Obstruction lights: red,
  45 HDR, 0.8 s on / 1.2 s off, per-building phase, on roof corners of buildings ≥ 60 m.

## Trees
* A2 `tile.trees` (LiDAR: x, z, ground, height, crown radius, type) when present; otherwise procedural fill from
  A1's canopy mask (B channel, 8 m/px) on a jittered 7 m / √treeDensity grid, rejecting water, paved, building
  footprints and exclusions; type mix by canopy density (parks: cypress / pine / eucalyptus; streets: broadleaf,
  palms), ground height from A1's height tile.
* Near (< 150 + 300 × treeDensity m, per-tree jittered threshold): global instanced icosphere crown (80 tris) +
  trunk, leafy alpha-tested crown edges/holes within 220 m (double-sided), cast shadows within 260 m (custom depth
  material collapses farther instances), wind sway (`uWind`), crown shapes by type (cone conifers, flat
  irregular cypress, tall eucalyptus, palms). Far (to `cityRadius`): per-tile instanced octahedra (8 tris), thinned
  with distance (trees are stored sorted by a random seed, so `instanceCount` draws a uniform random subset;
  crowns grow by 1/√fraction to keep the canopy closed; the shader applies the same per-tree rule, so near/far and
  thinning never double-draw). Colour = type colour mixed with the orthophoto under the tree.

## Performance (high preset: cityRadius 4 km, cityFarRadius 20 km; SwiftShader 960×540 test runs)
Offline triangle budget of the selected node set (`node tools/D/budget.mjs x y z`, all shown nodes, before frustum
culling): Mission 400 ft **2.58 M** (near 0.94 / near2 1.00 / mid 0.38 / far 0.26 M), downtown 1,500 ft **1.95 M**.
In-app (`engine.city.stats`, whole shown set, no culling; renderer.info = whole frame incl. terrain, water, sky,
shadow cascades and post):
| view | city nodes | city tris | city draw calls (est.) | trees (far + near 3D) | frame calls / tris |
|---|---|---|---|---|---|
| Mission/Castro 400 ft 16:30 (before near2 tier) | 69 | 2.56 M | 135 | 146 k + 1.7 k | 211 / 5.4 M |
| Golden Gate Park 800 ft 11:00 | 112 | 2.46 M | 188 | 155 k + 14.6 k | 196 / 6.9 M ¹ |
| Church St street level 11:00 | 164 | 2.71 M | 240 | 100 k + 2.5 k | 198 / 3.6 M |
| SoMa 3,000 ft 21:30 (night) | 147 | 1.83 M | 306 (incl. 147 light sprites) | 15 k | 237 / 2.2 M |
| **all modules** downtown 1,500 ft 15:00 (E landmarks, clouds, …) | 134 of 149 | 1.94 M | 177 | 14 k | 264 / 2.5 M |
| **all modules** Sanchez St street level | 166 | 2.58 M | 242 | 105 k + 1 k | 221 / 3.3 M |
| **all modules** SoMa 3,000 ft 21:30 | 146 of 185 | 2.03 M | 320 (incl. lights + pools) | 15 k | 312 / 2.5 M |
¹ the near-tree set was drawn in all shadow cascades; fixed afterwards (near radius 150 + 300 × treeDensity m,
shadow casters only within 260 m).
City draw calls are counted over all shown nodes; three.js frustum culling removes most of them (whole frame incl.
terrain/water/sky/shadows/post stayed at 196–315 calls). Worst city triangle load seen: 2.7 M (all nodes, no culling)
≤ 3.5 M budget.
* Builds: 2 workers, 4–110 ms per node off-thread; results integrated ≤ 2 per frame (12 in `test=1`); a node loads
  its A2 tiles 4 at a time. Under SwiftShader (seconds per frame, all modules) the full 20 km set takes > 3 min to
  stream, so `waitIdle(180000)` may return false with the far ring still arriving (near/mid tiers are prioritised).
* `update()` CPU (EMA, SwiftShader machine under load, while streaming): 1.5–3.5 ms; steady state is a loop over
  ~150 nodes (+ a near-tree refill every ≥ 0.5 s / 45 m of travel).
* GPU memory: ~39 B/vertex; downtown far node (16 tiles) 10.5 MB, dense near tile ~4.7 MB; CPU copies released.

## Screenshots (`shots/D/`, 960×540, SwiftShader)
`01_downtown_1500` (first version), `02_mission_400`, `03_ggp_800`, `04_street` (Church St, park trees),
`05_soma_night_3000`, `06_downtown_golden_all` + `07_downtown_1500_all` + `08_street_sanchez` + `09_soma_night_all`
(all modules: E's Bay Bridge / Oracle Park replace A2's placeholders through exclusions), `10_mission_cityonly`
(`only=city`: no terrain module → roofs fall back to A2 roof colours; trees still come from A1's data).
All runs `ok: true` with no console errors (`only=terrain,water,city`, `only=city`, and all modules). Re-run: `tools/D/shot.sh name "x,y,z" "x,y,z" hour`
or `node tools/shot.mjs … --steps tools/D/steps_b.json`.

## Known issues / TODO
* Main-thread fallback builds a whole node per frame (not time-sliced to 4 ms) — only used if workers are blocked.
* A2 decodes tiles on the main thread (5–40 ms per dense tile) — hitches while streaming fast; a decode in the
  worker would need A2's decoder to be importable there.
* No A2 roof meshes yet (flag `mesh` set, no arrays) — parametric roofs over the oriented box only.
* Bridge towers present in A2's buildings (Bay Bridge) show as boxes unless E registers exclusions (E does).
* Night: walls/roofs stay fairly readable because of R's night ambient boost + exposure 14; lit windows are
  0.09 HDR (low end of R's table) with a darker distant average to avoid a glowing grey city.
* Procedural tree fill relies on A1's canopy mask (8 m/px): parks/forest are right, individual street trees are
  approximate; A2's LiDAR trees replace the fill automatically per tile when present.
* Not done: piers/wharves (imagery shows them flat), A2 roof meshes, bay-window geometry on row houses.

## Credits
* earcut — Mapbox, ISC licence (copy from three.js r186 `src/extras/lib/earcut.js`).
* Data: A2 (Overture Maps Foundation incl. OpenStreetMap contributors ODbL, USGS 3DEP LiDAR), A1 (imagery/masks).
