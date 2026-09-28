# C — clouds, weather, marine layer ("Karl the Fog"), cirrus, cloud shadows

Status: **working** (see §7 for validation shots and known issues).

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

## 3. Rendering (R's hook, stage `volumetrics`)
1. **March** (MRT, RGBA16F): at 1/2 (high/ultra) or 1/4 (low/medium) resolution per axis; ray segment limited by
   R's half-res linear depth (min-downsampled for 1/4) → clouds are hidden by terrain, buildings, aircraft.
   Two slabs (marine layer, cloud layer) marched front to back; per-segment step count from its length, sample
   distribution `t = t0 + len·((i+j)/n)^p` (p→2 for long segments starting near the camera → small steps near,
   long steps far), `j` = 64² void-and-cluster blue noise + golden-ratio frame offset. Early out at T < 0.01.
2. **Density**: coverage (2 octaves of 2D fBm in the wind-advected air-mass frame, slowly evolving) → cells =
   remap(3D Perlin-Worley, 1−coverage, 1) → cumulus "dome" profile (flat base, a cell of strength c reaches
   height fraction c/0.85) blended into a stratocumulus profile as cover → 0.9 → Worley-fBm erosion (wispy base,
   billowy top). Marine layer: footprint map × wind-scrolled breakup noise, top = 240 m·(0.35…1) ± 60 m rolling
   (3D noise), wispy eroded top.
3. **Lighting**: Beer–Lambert light march (3–6 doubling steps, reusing the sample's coverage), multiple-scattering
   octaves (a=0.35, b=0.55, phase anisotropy halves per octave), dual-lobe Henyey–Greenstein (g 0.8 / −0.3),
   view-dependent powder, key light = R's key light (sun; moon at night) × `atmTransmittanceToward()` (sunset
   colours, Earth shadow), ambient = sky irradiance (top) → ground bounce (bottom), warm city glow on bases at
   night from the built-up map, cumulus shadow map applied to the fog. Aerial perspective via
   `aerialPerspectiveUv()` at the transmittance-weighted cloud distance.
4. **Cirrus**: plane at 9 km, fibrous anisotropic noise aligned with the wind, 2.6× wind drift, own AP.
5. **Temporal resolve**: reprojection with the cloud distance, 3×3 min/max clamp, blend 1/(n+1) → 0.08–0.14;
   restarted on camera cuts (> 250 m or > 20° in a frame).
6. **Composite**: joint-bilateral 4-tap upsample (full-res log depth vs march depth) → `color·T + L`.

## 4. Quality presets (`clouds` setting)
| preset | march res | steps | light steps | detail | octaves | shadow map | max dist |
|---|---|---|---|---|---|---|---|
| low | 1/4 | 40 | 3 | no | 2 | 128² | 50 km |
| medium | 1/4 | 64 | 4 | yes | 3 | 256² | 70 km |
| high | 1/2 | 72 | 5 | yes | 3 | 256² | 90 km |
| ultra | 1/2 | 112 | 6 | yes | 4 | 512² | 120 km |
Base noise 128³ R8 (2 MB; 64³ on low), detail 32³, weather 512² RGBA8 — all generated on the GPU at startup.

## 5. Karl the Fog footprint (maps.js)
320² cells over x,z ∈ [−40, 40] km. Presence starts at 1 on the Pacific edge and is advected eastward
(max of W/NW/SW neighbours): no decay over the open ocean, ×0.978/250 m over coastal/Bay water, ×0.955 over land,
blocked where the terrain is above the local fog top (0.35…1 × 240 m). Two north/south spreading sweeps fan the
tongue out inside the Bay. Result: thick over the Pacific, pouring through the Golden Gate (presence ≈ 0.6 → top
≈ 170 m ± 60 → the 227 m towers emerge), over the Sunset/Richmond/Presidio, clear downtown/East Bay; high ground
(Twin Peaks, Sutro, Marin Headlands ridges) stays above it.

## 6. Performance
(see §7)

## 7. Validation
(in progress)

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
