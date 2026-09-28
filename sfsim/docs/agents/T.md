# T — terrain + water

Status: **done (v1)** — CDLOD terrain with imagery virtual texturing, detail texturing, night light carpet,
FFT ocean with sky/planar reflections, sun glitter, depth colour, whitecaps, surf and shore foam.
Runs on A1's `engine.data.tiles` (tested with v0: heights L0–L8, masks L0–L7, Sentinel imagery L0–L5);
falls back to a flat textured plain + sea when no tile data exists.

Files (all owned by T):
```
src/world/terrain/index.js    engine.terrain system: binding, per-frame selection -> instances, streaming, API
src/world/terrain/select.js   CDLOD quadtree selection (ranges R_L = c·S_L, per-node height range cache)
src/world/terrain/caches.js   GPU tile caches: heights(+normals/bathymetry), masks, imagery (+page table)
src/world/terrain/gpu.js      texture-array allocation via three + raw uploads, GPU mip blits
src/world/terrain/shaders.js  terrain GLSL, groundTexture GLSL, lighting fallback
src/world/terrain/detail.js   procedural detail textures (6 layers, 1.5 MB GPU, no files) + landcover LUT
src/world/terrain/fallback.js flat plain when there is no tile data
src/world/water/index.js      engine.water system: near (terrain nodes) + far ring meshes, FFT driving, reflection
src/world/water/ocean-fft.js  GPU FFT ocean (JONSWAP wind sea + swell, 3 cascades), CPU wave-height sum
src/world/water/shaders.js    water GLSL
sandbox/T-mocktiles.js        development stand-in for engine.data.tiles (terrarium heights, synthetic imagery)
```

## APIs
* `engine.terrain.getHeight(x, z)` — passthrough to `tiles.getHeight` (0 without data).
* `engine.terrain.groundTexture = { uniforms, glsl, glslLod }` — self-contained (no terrain internals):
  spread `uniforms` (by reference) into your ShaderMaterial and add `glsl` to the **fragment** shader:
  `vec3 groundAlbedo(vec2 worldXZ)` (best resident imagery, linear colour, ≤ L8 = 1 m/px, gradients from
  the continuous tile coordinate so no seams) and `vec3 groundAlbedoLod(vec2 worldXZ, float lod)`.
  `glslLod` only defines `groundAlbedoLod` (use it in **vertex** shaders — `glsl` uses dFdx).
  Uniform names are prefixed `tg*`. Outside the root or before any imagery is resident it returns
  `tgFallback` (dark green-grey).
* `engine.terrain.requestDetail(x, z, radius)` — hint (spawns/teleports): warms A1's packs and requests
  the finest imagery around the point for ~4 s at high priority.
* `engine.terrain.pending` — imagery/heights/masks needed by the current view that are not resident yet;
  `engine.terrain.waitIdle(ms)` → Promise<boolean> (true when everything visible is resident).
* `engine.terrain.stats` — `{nodes, instances, heightUploads, imageryUploads, imageryResident, inFlight, lodC, cpuMs}`.
* `engine.water.getWaveHeight(x, z, t = engine.time.simTime)` — metres above sea level of the displaced
  surface (48 dominant spectral components of the same FFT spectrum, same Bay/ocean/shoaling scaling as the
  renderer; 0 on land). Waves are animated with `engine.time.simTime` (they stop when paused).
* Camera layer **1 (`REFLECT_LAYER`)**: objects enabled on layer 1 appear in the planar water reflection
  (water `ultra`). Terrain is on it. **Requests: E (bridges, big landmarks) and D (tall buildings, far
  city LOD) — `mesh.layers.enable(1)` on a cheap subset.**

## Terrain design
* **Quadtree** = the tile pyramid (§4.1). Node (L,i,j) is drawn as up to 4 quadrant instances of one
  G×G patch (G = 32, 16 on terrainDetail 0) → **one instanced draw call** for all terrain (+skirts).
  Ranges `R_L = c·S_L`, `c = clamp(2 / (512·θ·q), 3, 10)` where θ is the pixel angle (fov, render height)
  and q the quality factor → imagery texel ≤ 1 pixel at the near end of every LOD ring (1080p: c ≈ 3.65).
  Selection = Strugar's CDLOD (3D distance to the node's height-range box, frustum culled per quadrant).
* **Geomorphing**: odd vertices slide onto the parent grid (xz) while the height blends to the
  **parent-level height tile** sampled at the snapped position (both tiles are bound per instance), so the
  fully morphed mesh is bit-identical to the coarser neighbour (exact texelFetch at sample positions,
  `'\'` diagonals) → no cracks, no popping. Skirts (2 m + 1 % of node size) cover transient fallbacks.
* **Heights**: GPU LRU cache (R32F 129² array, 160–410 layers) + derived normal/bathymetry array
  (RGBA8: normal xz, √depth, land height). Uploaded synchronously from A1's resident tiles (≤ 48/frame);
  L0–L2 pinned. Nodes deeper than the data sample ancestor tiles bilinearly.
* **Imagery virtual texture**: `DataArrayTexture` 516²×`imageryCache` layers, SRGB8_ALPHA8, full mip chain
  generated per layer by GPU blits (linear-light averaging), anisotropy ≤ 8, 2 px borders → no seams.
  Each node uses its own-level tile or the best resident ancestor (UV transform); requests are sorted by
  (distance/node size + off-centre penalty), ≤ 8 in flight (12 ultra), ≤ 4 uploads/frame and ≤ 6 ms.
  New tiles fade in over 0.3 s; each node also blends toward its parent imagery with the same morph
  factor as the geometry (no texture popping at LOD rings). LRU never evicts tiles used this frame;
  L0–L2 pinned. Prefetch: every 0.5 s a request pass around the position 2–6 s ahead along the velocity,
  plus `tiles.prefetch()` for pack warm-up. A 256² page table (L8 grid) tracks the best resident tile per
  cell for `groundAlbedo`.
* **Detail** (fades 100→400 m, 150→550 m on terrainDetail 3): landcover class (mask G, nearest texel) → one of 6 procedural detail
  layers (grass, forest floor, asphalt/concrete, sand, rock, soil; classes mapped by name from
  `tiles.json`), slope > ~20° → rock; luminance modulation only (imagery colour kept), two rotated scales
  + macro noise against tiling, detail normals. Disabled on terrainDetail 0.
* **Lighting**: R's `keyLightIrradiance(vWorld) * N·L * sunShadow(vWorld, N) + skyIrradiance(N)` / π
  (moonlight at night); the normal used for N·L is flattened 35 % toward up because the imagery has baked
  shading. No fog (R applies aerial perspective).
* **Water-covered ground** (mask water fraction or class 106 mud flat, at/below ~3 m): imagery is
  desaturated toward turbid grey-green/brown (tidal flats SE of SFO are above the DEM's sea level, so the
  water plane is depth-hidden there and the raw Sentinel green used to show).
* **Night**: street-light-like dots (one potential light per 20 m cell, radius 1.6 m, radiance 3 per R's
  HDR table, sodium/warm-LED) from the built-up mask (A) × smoothstep(0.45, 0.95, `nightFactor`); dots
  smaller than a pixel are replaced by a dim, clustered area average (≈ 0.005–0.02 × built-up; most street
  light is shielded downward), so no aliasing/shimmer.
  Only beyond 0.85 × `cityFarRadius` when the city module exists (else beyond 1.2 km).
* **Far ring**: A1's `far` data is not delivered yet → `far.js` draws a coarse land ring (root-edge heights
  sloping to sea level, root-edge imagery smeared outward) on the land side of the ocean/bay line; the
  water far ring covers the Pacific side.

## Water design
* Near water = the terrain instances whose node minimum height < 1.5 m (flat patches, same morph → no
  cracks with displacement); far water = a ring from the root edge to ±524 km. With no far terrain data
  (A1 `far` not delivered yet) the far ring is drawn only on the Pacific side of the ocean/bay line.
* **FFT** (water high/ultra, needs EXT_color_buffer_float): 256² × 3 cascades (1024 m / 128 m / 16 m
  patches, band-limited), JONSWAP (fetch 300 km for the long cascade, 20 km for the short ones) with
  **frequency-dependent cos²ˢ spreading** (s = 6 at the peak, falling as (ω/ωp)^-2.5 to 1 for short
  waves → short-crested, non-streaky ripples) from `env.wind` (or the weather preset) + a soft 12 s WNW
  swell (cos¹⁶, Hs ≈ 0.8 + 0.04·U).
  18 offscreen passes/frame (1 evolve MRT, 16 Stockham butterflies MRT, 1 finalize per cascade).
  Outputs: displacement array (λDx, Dy, λDz) and slope array (sx, sz, E[s²], Jacobian), RGBA16F mipmapped.
* **Regions**: an analytic ocean/bay polyline (Golden Gate transition) gives `oceanExposure`; the long
  cascade (swell) is scaled 0.15 in the Bay and 1.0 on the Pacific; shoaling damps waves in < 4 m.
* **Shading**: LEAN (mip-averaged slopes + variance) → GGX roughness, so distant glitter becomes a
  broad sun road; the resolved slopes of the two short cascades fade to 35 % between 120 m and 2.2 km
  and their energy moves into roughness (calm, mostly sky-reflecting surface from altitude); Fresnel sky reflection from `env.skyEquirect` (mip by roughness) or a gradient;
  GGX key-light specular (HDR, bloom); body colour by depth (A1 bathymetry in the normal tiles) for bay
  (turbid grey-green/brown, ≥ 42 % opaque even at the shore, 95 % by ~5 m) vs ocean (deep blue, clear);
  depth-based transparency over the seabed imagery; whitecaps
  from the Jacobian (wind dependent); moving surf bands where exposure > 0 and depth < 8 m (Ocean Beach,
  Baker Beach), swash foam at the waterline; land-mask and above-sea-level discard at the shore.
* **Planar reflection** (water `ultra`): half-res HalfFloat target, mirrored camera with an oblique
  near plane at the water, layer 1 only, shadows not re-rendered; composited over the sky reflection
  (reflections lack aerial perspective — acceptable at half res).

## Quality settings
| setting | effect |
|---|---|
| `terrainDetail` 0/1/2/3 | patch 16/32/32/32, texel quality q 0.65/0.85/1.0/1.25, detail off/on/on/on (farther on 3) |
| `imageryCache` | imagery layers (48/96/160/256 → ~68/135/227/363 MB GPU); height layers = 1.6× (≥160) |
| `water` low / high / ultra | noise normals, no FFT / FFT 3×256² / FFT + planar reflection |
| `cityFarRadius` | start of the night light carpet |

## Performance
Measured at 960×540 on A1 v0 data (views: SFO 1,500 ft, downtown 3,000 ft, Ocean Beach 300 ft, sunset,
city at 8,000 ft, runway 20 ft, night): 42–80 selected nodes → 128–250 quadrant instances
(≈ 0.26–0.5 M triangles incl. skirts), 99–219 water instances; 60–120 imagery tiles resident per view.
Draw calls: terrain **2** (CDLOD instanced + far land ring), water **2** (near instanced + far ring) + 18
offscreen FFT passes (+1 reflection scene pass on ultra, layer-1 objects only). Selection + instance fill
≈ 0.3 ms (Node benchmark, warm caches); zero steady-state allocations (typed-array instance buffers,
cached node infos, no per-frame objects). Upload budgets: ≤ 4 imagery tiles and ≤ 6 ms per frame,
≤ 48 height tiles, ≤ 24 masks. (SwiftShader's software texture uploads dominate the test-harness CPU
times; they are not representative of GPUs.)

## Testing
`node tools/shot.mjs --url "/?autostart=1&test=1&only=terrain,water&camera=free&pos=x,y,z&look=x,y,z&time=15"
--eval "await engine.terrain.waitIdle(170000)"`. Mock data (only while A1 was missing): terrarium heights
converted by `/home/user/work/T/make_mock.py` into `shots/T/mock/` (git-ignored), installed with
`(await import('/sandbox/T-mocktiles.js')).install(engine)`.

## Requests to other modules
* **R**: every draw with the lighting GLSL logs `GL_INVALID_OPERATION: Mismatch between texture format and
  sampler type` for the first frames(s) — `sfShadowMap` (sampler2DShadow) is `null` until the shadow map
  exists, so three binds a plain 2D texture. Please bind a 1×1 depth texture with compare mode as the
  default (the draw is skipped while the error occurs).
* **A1**: `tiles.json.far` (+ imagery) — T will replace the stand-in land ring. L6–L9 imagery over SF/SFO
  is picked up automatically (no code change).
* **E / D**: enable camera layer 1 on bridges / tall buildings for planar water reflections.

## Known issues / todo
* Far ring: stand-in land ring until A1's `far` data exists.
* Planar reflections have no aerial perspective; only layer-1 objects are reflected.
* Inland lakes above sea level get no animated water surface (imagery only).
* Close range is limited by the v0 imagery (Sentinel 8 m/px): runways/streets are blurry until A1's
  L6–L9 imagery lands (streamed automatically); detail textures add grain only.
* Water colours/foam were tuned on SwiftShader screenshots only (no GPU check of FFT timing yet).
* Screenshots: `shots/T/r1_*` (SFO, downtown, Ocean Beach surf, sunset glitter), `r2_tam8000`,
  `r3_gg_ultra` (planar reflection on), `r3_groundtex` (groundAlbedo test plane), `r3_night`;
  polish round (calm water, sun road, turbid bay): `p1_gg1000_1730`, `p1_pacific500`, `p2_sfo1500`,
  `p2_gg1000_1730` (ultra, planar reflection of the headlands).

## Credits
All textures are generated at runtime (no files). Algorithms: CDLOD (F. Strugar 2009), Tessendorf
"Simulating Ocean Water" (2001), JONSWAP (Hasselmann et al. 1973), LEAN mapping (Olano & Baker 2010),
GGX (Walter et al. 2007), oblique near-plane clipping (E. Lengyel 2005). Mock heights (dev only, not
shipped): Mapzen/AWS Terrain Tiles (terrarium), © contributors per their attribution (USGS 3DEP, NOAA…).
