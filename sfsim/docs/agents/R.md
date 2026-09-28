# R — render core (sky, lighting, shadows, atmosphere, HDR pipeline)

Status: **working** — sky/sun/moon/stars, Hillaire atmosphere + aerial perspective, cascaded shadows on
all built-in lit materials, cloud-shadow hook, PMREM/SH sky lighting, HDR pipeline (GTAO, bloom, auto
exposure, ACES, FXAA/TAA/CAS) and the pass-hook API. Main app smoke test `?only=none` → `ok: true`.

## 0. Quick start for other agents (C: clouds, T: terrain/water, D/E/F/I/M: materials & lights)
1. **Built-in materials** (`MeshStandardMaterial` etc.): nothing to do — sun/moon light with atmospheric
   transmittance, 4 shadow cascades, cloud shadows and sky light are automatic. Set `castShadow` /
   `receiveShadow`. No fog, no lights, no `scene.background`.
2. **Custom shaders**: `fragmentShader = engine.sky.lighting.glsl + engine.sky.atmosphere.glsl + yours`,
   `uniforms: { ...engine.sky.lighting.uniforms, ...engine.sky.atmosphere.uniforms, ...yours }`
   (spread = by reference; both GLSL blocks are include-guarded). Output **linear HDR radiance**, no fog.
3. **Post passes** (clouds etc.): `engine.pipeline.addPass({ name, stage: 'volumetrics', order, render(renderer, ctx) })`
   — read `ctx.colorTex`, write `ctx.writeTarget` (see §5 for the full example).
4. **Emissive lights**: see the table in §1 (e.g. windows 0.04–0.3 × nightFactor, street lights 1–4,
   runway edge 10–40, approach/strobes 60–300).
5. **Cloud shadows (C)**: set `engine.sharedUniforms.uCloudShadowTex.value` and
   `uCloudShadowParams.value.set(centerX, centerZ, 1/size, strength)`; texture `.r` = sun transmittance.


Files (all owned by R):
```
src/render/sky/index.js       engine.sky system: time/astro, atmosphere driving, key light + shadows, sky dome, stars, env maps, env.*
src/render/sky/astro.js       NOAA sun, Meeus-47 moon (+parallax, phase), sidereal time + precession matrix
src/render/sky/atmosphere.js  Hillaire 2020 LUTs (transmittance, multi-scattering, sky-view, aerial-perspective froxels) + public GLSL
src/render/sky/shadows.js     KeyLight + CascadedSunShadow, ShaderChunk patches, material uniform hook, public lighting GLSL
src/render/sky/skyshaders.js  sky dome / stars / env-map shaders
src/render/sky/stardata.js    GENERATED star catalogue + Milky Way raster (tools/R/make_stars.py)
src/render/post/index.js      engine.pipeline system (render targets, stages, hook API)
src/render/post/shaders.js    AO, atmosphere, bloom, exposure, tone map, FXAA, CAS, TAA shaders
sandbox/R-lighting.html       test scene (never loaded by the app)
tools/R/make_stars.py         regenerates stardata.js
```

## 1. HDR units (read this before writing emissive or custom lighting)

All radiance in the scene (materials, sky, clouds, emissives) is **linear, in one arbitrary HDR unit**:

| quantity | value |
|---|---|
| sun illuminance above the atmosphere (`SUN_E0`) | 4.0 (× white-balance tint 1.0/1.07/1.2) |
| sun illuminance at sea level, noon (Sep 27, el 50°) | ≈ 3.4 → a white Lambert surface facing the sun has radiance ≈ 1.1 |
| clear blue sky radiance (zenith … horizon) | ≈ 0.1 … 0.6 |
| full-moon illuminance (boosted ~10000× for playability) | ≈ 0.088 × phase law (bluish tint) |
| exposure hint `env.exposure` (multiplier before tone mapping) | 1.0 (sun ≥ 20°), 1.9 (3°), 2.8 (0°), 5 (−3°), 9 (−6°), 12.5 (−9°), 14–14.5 (night) |

`env.exposure` is the **exposure hint** (a function of sun elevation); the GPU auto exposure measures
the frame (centre-weighted log average) and stays within **0.5×…2.3×** of the hint, adapting smoothly
(eye adaptation). So night scenes are exposed ~13× brighter than noon.

### Emissive guidance (MeshBasicMaterial colour or `emissive × emissiveIntensity`)
Values are linear radiance; multiply night-only lights by `env.nightFactor` (0 day … 1 night).
Displayed brightness ≈ value × exposure; ACES maps ~1 to "bright", ≥ 4 to near-white, bloom
starts to show clearly above ~20 (after exposure).

| light | day (exposure ~1) | night (exposure ~13) | suggested value |
|---|---|---|---|
| lit windows (warm) | invisible (scale by nightFactor) | soft warm glow | **0.04 – 0.3** |
| street lights (sodium / LED heads) | off | bright points + small glow | **1 – 4** |
| building/landmark floodlighting (surface emissive) | off | | 0.02 – 0.1 |
| runway edge / taxiway lights (always on) | visible points | strong points, glow | **10 – 40** |
| approach lights, PAPI, beacons, strobes | clearly visible | big glow | **60 – 300** |
| aircraft nav lights | visible | glow | 20 – 60 (strobes 300) |
| car headlights / tail lights | faint | points | 3 – 10 / 1 – 3 |

(The ARCHITECTURE example "windows 0.5–4, runway 20–200" is too bright for night exposure ~13:
use the table above.)

## 2. `engine.sky` API

```js
sky.setTimeOfDay(hours)      // local PDT hours (wraps 0..24), emits 'timeOfDay' {hours}
sky.getTimeOfDay()           // current hours; time flows with settings.timeFlow (0 frozen, 1 real, >1 fast)
sky.getDate()                // {year, month, day} (advances past midnight)
sky.sunLight                 // THE key light (three 'SunLight' type: direction = position, no target)
sky.moonLight                // same object: the key light carries moonlight when the sun is < -4°
sky.keyIsMoon                // true at night
sky.sun, sky.moon            // astro results {az, el, elApparent, ra, dec, ...} (+ moon phaseAngle, illumination)
sky.lighting  = { uniforms, glsl }   // custom-shader lighting (below)
sky.atmosphere = { uniforms, glsl, model }  // custom-shader atmosphere (below)
```
Events: emits `timeOfDay` on `setTimeOfDay` and once per simulated minute while time flows; listens to
`settings` (shadows, shadowDistance, quality) and `weather`.

### env fields written every frame
`sunDir` (unit, toward the refracted sun), `moonDir`, `sunElevation` (deg, apparent), `sunColor`
(**sun irradiance at the camera** after the atmosphere; a white Lambert surface facing the sun has
radiance `sunColor/π`), `moonColor` (same for the moon), `ambientColor` (sky irradiance on an
upward-facing surface, from the SH probe), `skyZenithColor`, `skyHorizonColor`, `hazeColor` (radiance),
`hazeDensity` (extinction 1/m at the camera altitude), `nightFactor`, `exposure` (hint), `envMap`
(PMREM, also `scene.environment`), `skyEquirect` (HDR equirect, `GLSL_SKY_UV` mapping, **no sun/moon
discs** — add sun/moon glints analytically with `sunDir/sunColor`, `moonDir/moonColor`).

## 3. Lighting for built-in and custom materials

* **Built-in lit materials** (Standard/Physical/Lambert/Phong/Toon) get automatically: the key light
  with **per-fragment atmospheric transmittance** (alpenglow on peaks while valleys are in the
  Earth's shadow), **cascaded shadows** (4 cascades), **cloud shadows** (C's texture), and
  **sky light + reflections** from `scene.environment` (PMREM of the sky incl. an approximate ground).
  Just set `castShadow` / `receiveShadow`. Do not add lights (except ≤ 2 SpotLights for the player's
  landing lights). `customDepthMaterial` is honoured for custom vertex deformation in the shadow pass.
* **Custom ShaderMaterials**: add `engine.sky.lighting.glsl` to the fragment shader and spread
  `...engine.sky.lighting.uniforms` into `uniforms`:
  ```glsl
  float sunShadow(vec3 worldPos, vec3 worldNormal); // cascades x cloud shadow, 1 = lit (normal may be 0)
  vec3  skyIrradiance(vec3 worldNormal);            // SH L2 of the sky (+ground bounce), irradiance
  vec3  keyLightIrradiance(vec3 worldPos);          // sun (or moon at night) after atmosphere + clouds
  vec3  keyLightDir();                              // world, toward the key light
  vec3  sfDiffuseLighting(vec3 worldPos, vec3 n);   // (key*NdotL*shadow + sky)/PI -> multiply by albedo
  ```
  Example: `vec3 rad = albedo * sfDiffuseLighting(vWorldPos, n);` then write `rad` (linear HDR).
  Do **not** apply fog/haze: the pipeline applies aerial perspective by depth.

## 4. Atmosphere GLSL (`engine.sky.atmosphere`)

`glsl` (declares its own uniforms, guarded) + `uniforms` (spread by reference):
```glsl
vec3 skyRadiance(vec3 dir);             // sky radiance seen from the camera (no sun disc), scene units
vec3 sunTransmittance(vec3 worldPos);   // atmosphere transmittance from worldPos toward the sun (0 in Earth shadow)
void aerialPerspective(vec3 worldPos, out vec3 inscatter, out vec3 transmittance);
                                        // camera -> worldPos; apply as color*transmittance + inscatter
void aerialPerspectiveUv(vec2 screenUv, float distMeters, out vec3 inscatter, out vec3 transmittance);
vec3 atmTransmittanceToward(vec3 worldPos, vec3 dir);
```
The aerial-perspective volume is built for the main camera each frame (48×27 froxels × 32 slices,
quadratic depth up to 160 km). Positions outside the view frustum are clamped to its edge.

## 5. Pipeline (`engine.pipeline`)

Order: scene (HalfFloat, MSAA 4× when `msaa=4`, Halton jitter when `taa`) → half-res linear depth →
GTAO (half res, bilateral) → **atmosphere** (AO + aerial perspective by depth; the sky itself is drawn
in the scene pass as the last opaque at the far plane so transparent objects blend over it) →
hooks `volumetrics` → hooks `afterAtmosphere` → TAA resolve → bloom (13-tap/Karis down, tent up,
energy-conserving mix) → auto exposure → hooks `beforeTonemap` → ACES (Hill) tone map + grading +
vignette + dither → FXAA (no MSAA/TAA) or CAS (render scale < 1) → canvas (sRGB).

### Hook API
```js
engine.pipeline.addPass({ name: 'clouds', stage: 'volumetrics', order: 0, render(renderer, ctx) { ... } });
engine.pipeline.removePass('clouds');
```
`ctx` (reused object, do not keep references across frames):
| field | meaning |
|---|---|
| `colorTex` | current HDR colour (linear, HalfFloat) = `readTarget.texture` |
| `readTarget` / `writeTarget` | ping-pong targets (same size); write your full result to `writeTarget` |
| `depthTex` | full-res **log** depth (decode with `GLSL_LOGDEPTH` + `sharedUniforms.uLogDepthFC`); 1.0 = sky |
| `halfDepthTex` | half-res **linear view depth in metres** (R32F, closest of 2×2; sky = 1e7 — or R16F with sky/far = 6.5e4 on devices without float targets: treat ≥ 6e4 as sky) |
| `halfRes` | `{ width, height }` of the half-res buffers |
| `camera`, `width`, `height`, `frame`, `dt`, `jitter` (uv offset of this frame's TAA jitter) | |
| `fullscreen(material, target)` | draws a full-screen triangle (use `glslVersion: THREE.GLSL3`, VS gets `position.xy` in NDC) |

Semantics: passes run in stage order then `order`. Before each pass `readTarget` holds the current
image; after `render()` returns the pipeline swaps (the written target becomes current). Return
`false` from `render()` if you did **not** write `writeTarget` (no swap). Exceptions are caught and
reported in `engine.errors`. Passes must composite over `colorTex` themselves (e.g. clouds:
`out = color * cloudTransmittance + cloudInscatter`). The `volumetrics` stage runs after aerial
perspective, so apply `aerialPerspective()` to your own samples.

Example (agent C, half-res clouds + full-res composite):
```js
const composite = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { tColor: { value: null }, tClouds: { value: null } },
  vertexShader: 'out vec2 vUv; void main(){ vUv = position.xy*0.5+0.5; gl_Position = vec4(position.xy,0.,1.); }',
  fragmentShader: 'precision highp float; in vec2 vUv; uniform sampler2D tColor, tClouds; out vec4 o;' +
    'void main(){ vec4 c = texture(tClouds, vUv); o = vec4(texture(tColor, vUv).rgb * c.a + c.rgb, 1.); }' });
engine.pipeline.addPass({ name: 'clouds', stage: 'volumetrics', order: 0, render(renderer, ctx) {
  march.uniforms.tDepth.value = ctx.halfDepthTex;           // linear metres
  ctx.fullscreen(march, cloudRT);                          // your half-res target (inscatter rgb, transmittance a)
  composite.uniforms.tColor.value = ctx.colorTex; composite.uniforms.tClouds.value = cloudRT.texture;
  ctx.fullscreen(composite, ctx.writeTarget);
} });
```

### Tunables
`pipeline.tonemapper = 'aces' | 'agx'`, `pipeline.bloomStrength` (0.045), `pipeline.grade`
`{ saturation, contrast, vignette, warmth }`, `pipeline.exposureBias`, `pipeline.manualExposure`
(> 0 fixes exposure), `pipeline.debug = 'ao' | 'noap' | 'noao' | 'nobloom' | 'nofxaa'` (URL `?rdebug=`).

## 6. Quality presets

| setting | effect |
|---|---|
| `shadows` off / low / high / ultra | none / 4×1024 cascades 6 taps / 4×2048 8 taps / 4×2048 12 taps (PCF radius widens for a low sun) |
| `shadowDistance` | outer cascade radius (600 / 1200 / 2000 / 3500 m); cascades geometric from ~distance/40 |
| `msaa` 4 | MSAA scene target; otherwise FXAA (or TAA when `taa`) |
| `ao` off / low / high | none / GTAO 2 slices × 4 steps r 2.4 m / 3 × 5 r 3.2 m (half res) |
| `postfx` low / high | 4-level box bloom / 6-level 13-tap bloom |
| `quality` high+ | 512×256 equirect + 128 px PMREM (else 256×128 / 64) |

## 7. Performance (design budget, 1080p mid-range GPU)
Sky-view LUT 256×128 ×32 steps, AP atlas 384×108 (≤20 steps), equirect every 2nd frame, PMREM only
when the sun moves > 0.4° / weather or altitude changes (amortised over 2 frames), shadows: cascades
0–1 every frame, 2 every 2nd, 3 every 4th frame (scissored partial atlas updates).

## 8. Requests to other modules
* **M/E/F**: transparent glass (canopies, windows) should use `depthWrite: false`, otherwise the world
  seen through it gets the aerial perspective of the glass depth (none).
* **All**: do not set `scene.fog`, `scene.background`, tone mapping or add directional/ambient lights.
* **C**: write `sharedUniforms.uCloudShadowTex/Params` (strength in `.w`); cloud shadows then apply to
  every lit material automatically. Use the hook API above for the clouds.
* **T**: water reflections: `env.skyEquirect` + analytic sun/moon glints. Terrain shader: please use
  `keyLightIrradiance(vWorld) * max(dot(N, keyLightDir()), 0.0) * sunShadow(vWorld, N)` instead of
  `uSunColor * dot(N, uSunDir)`: it is per-fragment (Earth shadow / alpenglow at sunset, distant
  terrain lit correctly from altitude) and it carries **moonlight at night** (the shadow maps follow the
  key light, so `uSunDir` + `sunShadow` are inconsistent at night).

## 9. Credits
* Star catalogue + Milky Way outlines: **d3-celestial** 0.7.35 data (`stars.6.json`, `mw.json`,
  Hipparcos-derived), © 2015 Olaf Frohn, BSD-3-Clause. Embedded (compact binary) in `stardata.js`.
* Atmosphere: S. Hillaire, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique"
  (EGSR 2020) — reimplemented; E. Bruneton's transmittance parametrisation.
* Sun: NOAA solar calculator (Meeus); Moon: J. Meeus, *Astronomical Algorithms* ch. 47.
* GTAO: Jimenez et al. 2016 (+ XeGTAO notes); bloom: Jimenez 2014 (CoD AW); FXAA: T. Lottes;
  CAS: AMD FidelityFX (MIT); ACES fit: S. Hill; AgX: three.js/Blender implementation (MIT).

## 10. Implementation notes
* Every exposed sampler is always bound to a valid texture: `sfShadowMap` falls back to a cleared 1×1
  compare-mode depth texture (a null `sampler2DShadow` makes WebGL drop the draw), and
  `sharedUniforms.uCloudShadowTex` defaults to 1×1 white until C sets it. The key light and the sky dome
  are on all camera layers / layer 1 so planar-reflection cameras (layer 1) see them.
* Sky dome = full-screen triangle at the far plane (depth 1.0, `renderOrder 1e7`, layers 0+1 so planar
  reflection cameras see it); stars = 5044 `THREE.Points` (V ≤ 6, B−V colours, extinction, twinkle);
  Milky Way = 256×128 equatorial texture; airglow + Bay-Area light pollution + a dark-blue night floor.
* Twilight: the sun's *sky* scattering is boosted by 2^(0.75·depression°) (≤ 9°) so the blue hour stays
  readable; env lighting gets an extra ambient boost (≤ 3.5×) at night. Direct light is never boosted.
* Key light: `sunLight` follows the sun until −4°, then the moon (fading in to −9°). Shadow rendering is
  suspended while the key light is below the horizon.
* Shadows: `CascadedSunShadow` (camera-centred spheres pushed 0.3 R forward, texel-snapped, 4×1 atlas,
  scissored partial updates: c0–1 every frame, c2 every 2nd, c3 every 4th); receivers pick the finest
  cascade containing them (box test) with a 10 % blend band and a fade at the outer edge; normal-offset +
  slope-scaled bias in texel units; Vogel-disk PCF rotated by interleaved gradient noise.
* ShaderChunk patches (applied in `sky.create`, before world modules): `shadowmap_pars_fragment`
  (4 cascades + our `getSunShadow`), `lights_pars_begin` (key-light helpers), `lights_fragment_begin`
  (per-fragment transmittance × cloud shadow for the sun light). Uniforms reach every material through an
  accessor on `Material.prototype.onBeforeCompile` (user `onBeforeCompile` functions still run and keep
  their program-cache keys).
* Env: `env.skyEquirect` (512×256 high / 256×128) every 2nd frame; PMREM from a three-convention equirect
  when the key light moved > 0.4°, visibility/cloud cover/altitude changed, or every 20 s (source frame N,
  PMREM frame N+1); SH from a 32×16 probe via async readback.
* TAA (medium preset): Halton(2,3) jitter, depth-based reprojection with closest-depth dilation, YCoCg
  variance clipping, Catmull-Rom history, cut detection. Objects moving with the camera (player aircraft)
  have no motion vectors: clipping limits ghosting, they are simply less anti-aliased.

## 11. Validation (SwiftShader, 960×540, `shots/R/`)
* Sandbox `sandbox/R-lighting.html?time=H&cam=city|west|east|high|up|low|shadow|south&vis=&cover=&cshadow=1&rdebug=`:
  noon (`t02_noon_city`), 15:00 shadows close-up (`t03_1500_shadow`: crisp, no acne/peter-panning),
  high-altitude AP (`t02_1400_high`: distant cones fade into blue haze, continuous horizon), golden hour
  (`t02_1870_west`, `t05_1870_city`), civil twilight (`t03_1935_west`), moonrise (`t03_1960_east`),
  moonlit night (`t05_2200_city`), Milky Way (`t03_2300_up`), 12 km visibility (`t03_fog12k_noon`),
  low preset (`t05_low_1730`: shadows off, FXAA), medium preset (`t05_medium_1730`: TAA).
* Main app `/?autostart=1&test=1&only=none&time=17.5` → `ok: true`, no console errors (`main_none_1730`).
* Main app `/?autostart=1&test=1&only=terrain,water&time=17.5` → `ok: true`, clean console
  (`main_terrain_1730b`: T's terrain shader uses `sunShadow()` — aircraft shadow, haze, horizon OK).

## Status
Done: everything listed at the top. Known limits: froxel AP is 48×27 in screen space (thin halos
possible at MSAA edges against distant terrain); no volumetric light shafts; moon has a procedural
albedo; the `taa` path has no per-object motion vectors.
