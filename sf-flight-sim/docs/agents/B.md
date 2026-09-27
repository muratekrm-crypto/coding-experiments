# Agent B — Terrain & Water

Owner of `src/world/terrain/**`, `src/world/water/**`, `sandbox/B-*`, `shots/B/`.

## What is built

### Terrain (`src/world/terrain`)
* **CDLOD** (Strugar) quadtree over ±65.5 km (`cdlod.js`): leaf 64 m, 12 levels, one shared
  N×N grid patch (N = 32, 16 on the lowest setting) **instanced in a single draw call**.
  Vertices collapse/morph onto the next coarser grid over the far end of each LOD range, so
  neighbouring levels meet exactly (no cracks, no popping). 3-D distance based (altitude aware),
  CPU frustum culling per node with min/max heights from a 256 m min/max pyramid.
  Nodes deeper than −18 m are skipped (the opaque deep water covers them).
* **Heights** (`tdata.js`): inner (4096², 8.8 m) + outer (2048², 62.5 m) packed with the coastline
  SDF into RG16F textures with a CPU-built mip chain; the vertex shader samples a continuous mip
  level from distance (no height aliasing, crack-free because the lod depends only on the final
  vertex position). Inner→outer cross-fade over 900 m at the inner edge; outer→ocean-floor
  (−60 m) fade over 4 km at the outer edge (the water covers it).
* **Inland lakes**: the data hydro-flattens *all* water to −1 m, which made lakes (Golden Gate
  Park, Lake Merced, reservoirs, salt ponds) 5–90 m deep pits. At load, water components not
  connected to the raster edge are filled flat at their lowest shore height (in place, so
  `engine.data.sampleHeight` sees it too) and shaded as glossy inland water.
* **Normals**: per-pixel from an RG8 normal map computed from the Float32 heights (mipmapped).
* **Texturing** (`material.js`, `MeshStandardMaterial` + `onBeforeCompile`, so sun, shadows and
  IBL work): Sentinel-2 imagery as macro albedo (Catmull-Rom when magnified + mild unsharp mask),
  land class → 8 procedural detail materials (grass, tree canopy, chaparral/shrub, sand, rock,
  urban, soil, wetland) generated on the GPU at startup (`detail.js`, tileable texture arrays with
  albedo+height and normal+cavity). Two dominant materials per pixel from the 4 nearest land-class
  texels with a noise domain warp (organic borders) + height blending; slope → rock; the imagery
  overrides vegetation (dark green pixels → tree canopy, pale → grass). Near and mid scales with
  anti-tiling; all detail periods are 1024/n m so the camera-relative detail origin (1024 m
  steps) never pops. Coast: wet band along the waterline from the SDF, tinted seabed under water.
* **CPU provider** registered with `engine.world.setTerrain()`: bilinear over the same Float32
  data and the same inner/outer/ocean fades as the GPU (difference ≤ half-float precision).

### Water (`src/world/water`)
* y = 0 surface to the horizon with the same CDLOD machinery (camera-centred 524 km root, land
  nodes skipped), one instanced draw call, `ShaderMaterial` with log-depth chunks, drawn in the
  opaque pass after other opaque geometry (`renderOrder = 100`) with premultiplied blending so
  shallow water shows the seabed (depth from the terrain height texture).
* Waves: 5 wind Gerstner waves + 3 Pacific swell waves (vertex displacement fading with vertex
  density, analytic per-pixel normals) + two 256² wave patches (28.4 m and 6.8 m) re-synthesised
  every frame on the GPU as 64 dispersive sinusoids each (Phillips spectrum from `env.wind` /
  weather wind), incl. the choppy-wave Jacobian for whitecaps. Gust modulation hides tiling.
* Shading: Fresnel sky reflection from `env.skyEquirect` (gradient fallback), GGX sun glint with
  roughness from the *lost slope variance* at the pixel footprint (no glitter aliasing far away),
  moon glint at night, body colour from the satellite imagery (blurred) + bay/ocean model,
  exposure-dependent (Pacific vs bay) wave heights, shoreline foam, Pacific surf lines, wind
  whitecaps.

## Public API
```js
engine.terrain.getHeight(x, z)          // m MSL (sea floor < 0), same data the GPU renders
engine.terrain.getNormal(x, z, outV3)
engine.terrain.isWater(x, z)            // sea-level water only (lakes are ground at their level)
engine.terrain.getSdf(x, z)             // signed distance to coastline, m (+ land)
engine.terrain.boundsOf(x0, z0, size)   // conservative [minY, maxY]
engine.terrain.setImagery('inner'|'outer', { image, minX, minZ, maxX, maxZ })  // runtime swap
engine.terrain.stats                    // { patches, triangles }
engine.water.getWaveHeight(x, z)        // Gerstner surface elevation (m) — floats/spray/cameras
engine.water.setFoam(0..1)
```
Settings: `terrainDetail` 0..3 (grid density, LOD distance, detail features), `water`
low/high/ultra (grid density, second wave patch). Both listen to the `'settings'` event.

## How to test
```
node tools/shot.mjs --url "/?autostart=1&test=1&only=terrain,water&time=13" --steps shots/B/steps4.json --w 960 --h 540
```
`shots/B/prelude.js` (pasted into the first step's eval) freezes the camera rig, hides the UI,
places the camera (`__P(x,y,z, lx,ly,lz, agl)`) and can emulate the sun (`__SUN(elev, az, I)`);
it injects `data/imagery_inner.jpg` via `setImagery` when the loader does not provide imagery.
URL params: `terrainSynth=1` (synthetic SF-like data), `terrainDebug=1` (detail only) / `2`
(material ids), `terrainWire=1`.

## Screenshots
`shots/B/i-*.png` (with imagery), `shots/B/r-*.png` (real DEM, no imagery), `shots/B/d-*.png` (debug).

## Known issues / TODO
* Planar reflections (water `ultra`) not implemented yet; water does not receive shadows.
* Beyond the 128 km outer region everything is ocean (as specified) — visible as a far "coast".

## Requests to coordinator
* **Agent A**: hydro-flattening sets inland lakes/reservoirs to −1 m (pits). B fills them at load
  (see above), but it would be cleaner to flatten inland water at its own surface level in the
  bake. Please also add the imagery files to the manifest (`imagery_inner.jpg` exists on disk).
* `world.getGround()` assumes water is at y = 0; B's `isWater()` therefore reports only sea-level
  water, so lakes behave as flat ground.
