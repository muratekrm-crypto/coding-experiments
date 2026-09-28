# C — clouds, weather, marine layer ("Karl the Fog"), cirrus, cloud shadows

Status: **working** — weather presets + transitions + wind, volumetric cumulus/stratocumulus, Karl the Fog,
cirrus, cloud shadows, night city glow; `ok: true` in the app. See §7 (validation) and §10 (known issues).

## 1. Files
```
src/render/clouds/index.js    engine.clouds system: weather state + transitions, wind, quality presets, passes, shadow map
src/render/clouds/shaders.js  GLSL: density model, raymarch (lighting), temporal resolve, depth-aware composite, shadow map
src/render/clouds/noise.js    GPU noise generation (3D Perlin-Worley, 3D Worley detail, 2D weather/cirrus), CPU blue noise
src/render/clouds/maps.js     ground-bound maps: marine-layer footprint (terrain-driven advection) + city-light map
data/clouds/ground.png        baked copy of the ground maps (320x320 RGBA, 80 km square) — optional, regenerated at runtime if missing
```

## 2. API (`engine.clouds`, order `ORDER.ENV + 10`)
```js
clouds.setWeather(id, { instant })   // id in WEATHER_PRESETS (core/env.js); 30 s smooth transition in flight,
                                     // instant before the flight starts, on 'spawn', or with {instant:true}.
                                     // Updates env.weatherPreset, env.weather (same keys + cirrus), env.wind; emits 'weather' {preset}
clouds.setWeatherParams({ cloudCover, cloudBase, cloudTop, marineLayer, visibility, windDir, windSpeed, turbulence, cirrus }, { instant })
clouds.getWeather()                  // { preset, transition (0..1), ...current interpolated values }
clouds.presets                       // preset ids
clouds.setQualityName('low'|'medium'|'high'|'ultra'|'off')   // normally driven by the `clouds` setting
clouds.enabled, clouds.visible, clouds.stats { marchW, marchH, cpuMs, noiseMs, mapsMs }
```
* `env.wind` = world m/s toward which the air moves (wind **from** `windDir`): `(sin(dir+180°), 0, -cos(dir+180°)) * windSpeed`.
* `env.weather` is one persistent object (mutated in place during transitions); visibility is interpolated
  geometrically, wind direction along the shortest arc.
* Per-preset extra `cirrus` amount (C's table `WEATHER_EXTRAS`): clear 0.3, fewClouds 0.5, scattered 0.35, overcast 0, karlFog 0.35.
* Cloud shadows: `sharedUniforms.uCloudShadowTex` (RGBA16F; **R = sun transmittance**, G = top of the shadowing
  layer in m) + `uCloudShadowParams = (centreX, centreZ, 1/32000, strength)`; texel-snapped, camera-centred 32 km.

## 3. Rendering (R's hook, stage `volumetrics`, order 0)
1. **March** (MRT, RGBA16F: radiance+transmittance / cloud distance) at 1/2 (high/ultra) or 1/4 (low/medium)
   resolution per axis; the ray segment is limited by R's half-res linear depth (min-downsampled for 1/4), so
   clouds are hidden by terrain, buildings and the aircraft. Fog slab and cloud slab are marched front to back in
   **one flat loop** (no duplicated loop bodies: SwiftShader/LLVM unrolls constant-bound loops), per-segment step
   count from its length (min step 28–60 m, cap 40–112), sample distribution `t = t0 + len·((i+j)/n)^p` (p → 2 for
   long segments that start near the camera: small steps near, long steps far), `j` = 64² void-and-cluster blue
   noise + golden-ratio frame offset. Early out at T < 0.01.
2. **Density** (`shaders.js` DENSITY): coverage = 2 octaves of 2D fBm in the wind-advected air-mass frame (slowly
   evolving offsets) → `cells = remap(PerlinWorley − carve(3.1× octave), 1 − coverage, 1)` → cumulus "dome"
   `clamp((cells − h)·1.6)` (flat base; a strong cell reaches the layer top, weak ones stay low; no flat plates at the ceiling) blended into a
   stratocumulus profile as cover → 0.9 → Worley-fBm erosion (wispy base, billowy top) + smoothstep sharpening.
   Local cloud-top variation from the weather noise. Marine layer: footprint map × wind-scrolled breakup noise,
   top = 240 m · (0.35…1) ± 60 m rolling (3D noise, 2.5× vertically compressed), eroded wispy top.
3. **Lighting**: Beer–Lambert light march toward the key light (3–6 doubling steps, 28 m…1.8 km, reusing the
   sample's coverage → one 3D fetch per light step), multiple-scattering octaves (a = 0.35, b = 0.55, anisotropy
   halves per octave), dual-lobe Henyey–Greenstein (g 0.8 / −0.3, 25 % back lobe), view-dependent powder, key
   light = R's key light (sun; moon at night, incl. R's fade) × `atmTransmittanceToward()` (sunset colours, Earth
   shadow), ambient = sky irradiance `env.ambientColor/2π` at the top → ground bounce at the base, warm city glow
   on bases at night (built-up map × nightFactor), cumulus shadow map applied to the fog deck (floored at 30 %).
   Aerial perspective via `aerialPerspectiveUv()` at the transmittance-weighted cloud distance.
4. **Cirrus**: plane at 9 km, fibrous anisotropic noise aligned with the wind, patchy large-scale mask,
   2.6× wind drift, forward-scattering phase, own aerial perspective, sunset-coloured through the transmittance LUT.
5. **Temporal resolve**: reprojection with the cloud distance, 3×3 min/max clamp, blend 1/(n+1) → 0.08–0.14;
   restarted on camera cuts (> 250 m or > 20° in one frame) and quality/resolution changes.
6. **Composite** (full res): joint-bilateral 4-tap upsample (full-res log depth vs the march depth), `color·T + L`.
7. **Cloud shadow map** (in `update()`, before the scene renders): 10 samples along the key light through the cloud
   layer from sea level, `mix(e^−τ, e^−0.12τ, 0.22)` (thick clouds still pass some diffuse forward light).
   The marine layer is excluded (the fog itself hides the ground; the bridge towers above it must stay sunlit).

## 4. Quality presets (`clouds` setting; URL `?clouds=low|medium|high|ultra|off` overrides, used by tests)
| preset | march res | steps | light steps | detail | octaves | shadow map | max dist |
|---|---|---|---|---|---|---|---|
| low | 1/4 | 40 | 3 | no | 2 | 128² | 50 km |
| medium | 1/4 | 64 | 4 | yes | 3 | 256² | 70 km |
| high | 1/2 | 64 | 5 | yes | 3 | 256² | 90 km |
| ultra | 1/2 | 112 | 6 | yes | 4 | 512² | 120 km |
Base noise 128³ R8 (2 MB; 64³ on low), detail 32³, weather 512² RGBA8 mipmapped — all generated on the GPU at
startup (~1 s CPU submit; percentile-calibrated from a 128×64 readback). No per-frame allocations.

## 5. Karl the Fog footprint (`maps.js`, baked in `data/clouds/ground.png`)
320² cells over x,z ∈ [−40, 40] km (R = fog presence, G = city light, B = terrain height/1000). Presence starts at 1
on the Pacific edge and is advected eastward (max of W/NW/SW neighbours): no decay over the open ocean, ×0.978 per
250 m over coastal/Bay water, ×0.955 over land, blocked where the terrain rises above the local fog top; two
north/south sweeps fan the tongue out in the Bay; east of the Presidio ×exp(−(x+8000)/6000). Values: Golden Gate
0.59 (top ≈ 170 m ± 60 → the 227 m towers emerge), Sunset 0.58, Richmond 0.47, Alcatraz 0.16, Ferry Building 0.08,
Oakland ≈ 0, Sutro/Twin Peaks 0 (above the fog).
**Regenerate** (after changing `maps.js`): run
`node tools/shot.mjs --url "/?autostart=1&test=1&only=clouds&cloudmaps=compute&clouds=low" --w 320 --h 180 --frames 1 --quiet --eval "const d=engine.clouds.maps.image.data; let s=''; for (let i=0;i<d.length;i+=8192) s+=String.fromCharCode.apply(null,d.subarray(i,i+8192)); return btoa(s);" > /tmp/bake.json`
then decode `shots[0].evalResult` (base64 → 320×320×4 uint8, row 0 = north) and save it as RGBA PNG
`data/clouds/ground.png` (e.g. numpy + Pillow). Without the file the maps are computed at startup from
`engine.data.tiles` (1–4 s, chunked), or analytically when no terrain data is present.

## 6. Performance
* GPU (estimate for a mid-range desktop GPU at 1080p, not measurable here — SwiftShader only): `high` march
  960×540 × ≤ 64 steps, ~10 texture fetches per dense sample (4 primary incl. carve/detail, 4–5 light, LUT,
  shadow) and 2–3 per empty sample, early out at T < 0.01 → ≈ 2.5–4 ms for scattered cumulus at grazing
  angles, less for overcast (rays saturate within a few hundred metres) or clear skies (pass skipped when cover,
  marine layer and cirrus are all 0). `medium`/`low` (1/4 res) ≈ 0.7–1.2 ms. Resolve + composite + shadow map
  ≈ 0.2 ms. 5 draw calls per frame (march, resolve, composite, shadow map, +1 depth downsample at 1/4).
* CPU: `update()` ≈ 0.02–0.05 ms, no allocations per frame. Startup: noise generation ~1 s CPU submit on
  SwiftShader (GPU work async), blue noise 35 ms, baked ground map load < 50 ms (runtime fallback 1–4 s); `clouds.create` 1.6 s in the full app on SwiftShader.
* SwiftShader (960×540, 4 contended cores): whole-app frames ~15–25 s at `high`; the tests pass without
  `?clouds=`, the quarter-res `?clouds=medium` is ~3× faster for iteration.

## 7. Validation (SwiftShader, 960×540, `shots/C/`, all `ok: true`, no console errors from C)
* `02b_probe.png` scattered cumulus at noon from 2,000 ft (`only=terrain,clouds&clouds=medium`): flat bases,
  puffy tops, ~40 % cover, cirrus streaks, cloud shadows on the city.
* `03a_golden_hour_sun.png` (18:42, fewClouds, looking at the sun): golden/orange lit cumulus and cirrus, bright
  forward-scattering rims near the sun, sun glare on the ocean.
* `03b_overcast_below.png` overcast deck from 1,150 ft: textured grey base, gaps, dimmed ground under the deck.
* `03c_inside_cloud.png` inside the overcast deck: soft grey-white white-out.
* `03d_night_glow.png` 22:00 overcast over the Bay: warm city glow on the cloud base over SF, dark deck overhead.
* `04a_karl_gate.png` Karl the Fog at 10:00 from 2,500 ft over the Marin Headlands (`only=terrain,water,
  landmarks,clouds`): fog pouring through the Gate, both bridge towers emerging, Headlands ridges above the fog,
  downtown skyline clear, cumulus shadows on the fog top.
* `04b_karl_overview.png` 7,900 ft over the Pacific looking east: fog deck over the ocean + western SF, Bay/East
  Bay mostly clear.
* `05a_scattered_below.png` (`high`, noon, 2,000 ft): cumulus field with flat bases and lobed tops (carving
  octave), cirrus, cloud shadows over SF; near clouds still soft at close range.
* `05b_scattered_above.png` (`high`, 8,900 ft): cumulus field from above out to a hazy horizon, shadows on the
  city and the ocean.
* `05c_overcast_above.png` (`high`, 8,500 ft): lumpy stratocumulus sea with a hole onto the city (a few flat
  "plates" at the layer ceiling → profiles fixed afterwards, re-checked in `06b`).
* Full app (all modules, `/?autostart=1&test=1&time=12&weather=scattered`): every boot stage passes (clouds.create
  1.6 s with the baked ground map), but that run hit the intermittent shared warm-up stall (reported to the lead),
  so no full-app screenshot yet; the profile fix after `05c` is therefore not visually re-checked.
* Also passed: `only=clouds` (no terrain; ground maps from tile data), `only=terrain,clouds`.

## 8. Requests to other modules
* **R (lighting)**: the cloud-shadow lookup is 2D, so an aircraft flying *above* a deck would be darkened by
  the deck below. The shadow texture's **G channel holds the top of the shadowing layer (m)**; please use
  `mix(tex.r, 1.0, smoothstep(tex.g - 50.0, tex.g + 50.0, worldPos.y))` in `sfCloudShadow`. Until then C fades the
  shadow strength when the camera is above an overcast deck.

## 9. Credits
* Cloud modelling/lighting after A. Schneider & N. Vos, "The Real-Time Volumetric Cloudscapes of Horizon Zero Dawn"
  (SIGGRAPH 2015) and GPU Pro 7; S. Hillaire, "Physically Based Sky, Atmosphere and Cloud Rendering in Frostbite"
  (SIGGRAPH 2016); multiple-scattering octaves after Wrenninge et al. (Oz, 2013). All code reimplemented; noise
  generated procedurally at runtime (no third-party assets).
* Blue noise: void-and-cluster, R. Ulichney (1993), reimplemented.

## 10. Known issues / limits
* Cloud shadows are a 2D lookup (R's contract): objects above a deck would be shadowed by it; C fades the shadow
  strength when the camera is > 300 m above an overcast top (see §8 for the proper fix on R's side).
* The world is flat (no Earth curvature): the cloud layer ends at the 50–120 km march distance and relies on aerial
  perspective to fade into the horizon haze; from high above a deck the last ~1° below the horizon shows hazy ground.
* Fair-weather cumulus are still somewhat rounded at mid range compared with MSFS (single base-noise cell +
  one carving octave + 32³ erosion); a 2nd erosion octave (or 64³ detail) on `ultra` would add crisper cauliflower
  detail. Inside-cloud white-out is on the grey side.
* GPU timings are design estimates (the machine only has SwiftShader).
* SwiftShader whole-app runs are slow (15–25 s per frame at `high`); on a heavily loaded machine a run once stalled
  in warm-up (also seen without clouds — reported to the lead, not reproducible).
