# D — city (buildings, trees, night lights)

Status: **working (v1)** — streamed LOD buildings from A2's tiles with procedural PBR facades, orthophoto roofs,
parametric roof shapes, night windows / street lights / obstruction lights, instanced trees (A2 LiDAR trees when
present, otherwise procedural fill from A1's canopy mask), building colliders. Not done: elevated freeway decks,
piers, ground light pools (see Known issues).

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
Quadtree over A2's 1024 m L7 tile grid (distance = 3D distance from the camera to the node square incl. altitude):
| level | node | used when | content |
|---|---|---|---|
| 0 near | 1 tile (1024 m) | d < `cityRadius` | every building (A2 lod 0–3): footprint walls (holes too), parametric roofs, party-wall culling (row houses: shared walls dropped or cut to the neighbour's height → no z-fighting), trees, lights, casts shadows |
| 1 mid | 2×2 tiles | d < 2 × `cityRadius` | A2 lod 0–1 as footprints (flat roofs), lod 2 ≥ 8 m as oriented boxes, lights |
| 2 far | 4×4 tiles | d < `cityFarRadius` | A2 lod 0 footprints + lod 1 boxes, lights |
Beyond `cityFarRadius` nothing (T's night carpet starts at 0.85 × `cityFarRadius`).
* Nodes are built in 2 Web Workers (Blob URL from the stringified builder; if `Worker`/Blob URLs are blocked the
  same builder runs on the main thread, one node per frame). Tile decoding is A2's `loadTile` (main thread).
* New nodes fade in with a screen-space dither (0.8 s); replaced nodes fade out with the **complementary** dither
  (no double surfaces, no holes). A coarse node is only replaced once all its replacements are built.
* One merged mesh per node (walls + roofs share one material → 1 draw call), one `THREE.Points` for its lights
  (visible only at night), one instanced far-tree mesh per near tile + one global instanced near-tree mesh.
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
* Near (< 250 + 450 × treeDensity m): global instanced icosphere crown (80 tris) + trunk, cast shadows, wind sway
  (`uWind`), crown shapes by type (cone conifers, flat irregular cypress, tall eucalyptus, palms). Far (to
  `cityRadius`): per-tile instanced octahedra (8 tris). Colour = type colour mixed with the orthophoto under the tree.

## Performance
(see "Measurements" below; updated after the test shots)

## Known issues / TODO
* Main-thread fallback builds a whole node per frame (not time-sliced to 4 ms) — only used if workers are blocked.
* A2 decodes tiles on the main thread (5–40 ms per dense tile) — hitches while streaming fast; a decode in the
  worker would need A2's decoder to be importable there.
* No A2 roof meshes yet (flag `mesh` set, no arrays) — parametric roofs over the oriented box only.
* Bridge towers present in A2's buildings (Bay Bridge) show as boxes unless E registers exclusions.
* Not done: freeway viaducts, piers/wharves, ground light pools.

## Credits
* earcut — Mapbox, ISC licence (copy from three.js r186 `src/extras/lib/earcut.js`).
* Data: A2 (Overture Maps Foundation incl. OpenStreetMap contributors ODbL, USGS 3DEP LiDAR), A1 (imagery/masks).
