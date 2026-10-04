# SF Flight v3: Architecture (binding integration contract)

Version 3.0.1, 2026-10-04. Owner: the lead architect. Status: **frozen for Phase 0**. Only the lead changes this file (§0.3).

This file is the contract every build agent follows. It defines:
- frames and units;
- modules, roles and file ownership;
- the APIs between modules;
- data formats and rendering rules;
- budgets, QA strategy and tooling;
- delivery constraints;
- agent working rules.

`PLAN.md` holds the execution plan: phases, task briefs, the review loop and delivery steps.

---

## 0. About this document

### 0.1 Precedence
When two sources disagree, the higher one wins:
1. The user's requests (§1).
2. This file.
3. The task brief in `PLAN.md`.
4. `docs/agents/<ID>.md`.

If a lower source contradicts a higher one, follow the higher one and file a contract proposal (§0.3).

### 0.2 Notation
- **MUST** criteria gate a task. **SHOULD** criteria are scored and reported.
- Criterion IDs A1…K3 and scenario cards S1a…S4c come from `/home/user/work/v3/research/msfs/REPORT.md`. Q0 copies them verbatim into `tools/qa/metrics/CRITERIA.md`.
- "Research" means `/home/user/work/v3/research/<topic>/REPORT.md`.
- Role IDs are listed in §5.1.

### 0.3 Change control
- Only the lead edits `ARCHITECTURE.md` and `PLAN.md`, and only between workflow runs.
- An agent that needs a contract change writes it under "Contract proposals" in its `docs/agents/<ID>.md`, with the reason and the evidence.
- Until the lead accepts a proposal, the current contract stands. Work around it inside your own files with a shim.
- Every accepted change bumps the version and adds an entry to the changelog at the end of this file.

### 0.4 How v3 was chosen
The three judged proposals were:
- **A**, fidelity first.
- **B**, robustness first.
- **C**, deliverability first.

The judges split. Judge 1 chose A (8.0, against C 7.6 and B 7.3). Judge 2 chose C (7.8, against B 7.4 and A 5.7). C has the highest mean score and wins the rank count:

| Proposal | Mean score |
|---|---|
| C | 7.7 |
| B | 7.35 |
| A | 6.85 |

The final architecture therefore combines three things:
- **C's skeleton.** This covers:
  - contracts-first Phase 0 with synthetic fixtures;
  - shippable milestones M1, M2 and M3, each with a private preview publish;
  - a redesign ladder for each module;
  - a `?selftest` page;
  - a visual reviewer that can reject work even when the metrics pass.
- **B's host-robustness and gate layer.** This covers:
  - asset URLs resolved from `import.meta.url`;
  - an artifact-host simulator, classic blob workers with a main-thread shim, and CSSOM-only styling;
  - context-loss recovery, safe mode, per-system timeouts and a soak test;
  - `gate.json` with an inputs hash, and a store of the best version for each criterion;
  - budget poses at the presets users actually run.
- **A's fidelity pillars.** These cover:
  - a virtual-textured best-source imagery stack;
  - a photometric pipeline with 4 shadow cascades;
  - the full night city and traffic light streams;
  - the QA API with depth and ID export;
  - the virtual-time pop test.

  Every technique A marked NEW sits behind a flag with a fallback that already ships (§14.1).

Every must-fix item from both judges is closed in §2.3.

---

## 1. User requests and where each is satisfied

| # | User request | Where it is satisfied |
|---|---|---|
| 1 | Fly around San Francisco, starting from SFO | §4: the world covers ±262 km. The default flight is a C172P lined up on KSFO 01R (§8.9). Other spawns are listed in §8.9. |
| 2 | Split all work across parallel agents | 16 roles with exclusive file ownership (§5). The plan runs 2 parallel lanes (PLAN §0). |
| 3 | Smooth, realistic, high quality, like MSFS | The TOP-10 visual pillars are mapped to techniques (§2.2, §7, §8). Budgets keep 60 fps on mid-range GPUs (§11). |
| 4 | The best quality possible | Per-page best-source imagery, the LiDAR city, voxel clouds, the Hillaire sky and JSBSim. A fidelity is lowered only through the documented ladder (§14). |
| 5 | Check everything end to end before delivering | QA mode, module and scenario gates, CSP matrix, artifact simulator, E2E on `dist/`, and soak (§12). |
| 6 | If anything fails, redesign it one by one and show the best version | Review, fix and verify loops; the redesign ladder; the best-version store with revert (§12.8, §14, PLAN §1). |
| 7 | Physics: Unreal suggested; search every option | §2.1 and §8.9: Unreal cannot ship as a static web page. We run JSBSim, which is the FDM inside Epic's own UE flight plugin. |
| 8 | If issues arise, try again | A failed gate is retried with the failure list. After 3 attempts, the next design on the ladder is used (PLAN §1). |
| 9 | Finally send a preview | M1 and M2 are private preview publishes. M3 is the final publish plus a screenshot gallery (§13, PLAN §5). |
| 10 | Built from scratch | No v2 code is copied. v2 is used as knowledge only. v3 research prototypes may be promoted (§15.9). |

---

## 2. Decision record

### 2.1 Key decisions

| Topic | Options considered | Decision | Evidence |
|---|---|---|---|
| Physics engine | UE5 web export, Pixel Streaming, Chaos, YASim, custom JS FDM, JSBSim | **JSBSim via Emscripten**. wasm (1.65 MB) is primary. The "hybrid-B" JS build (3.88 MB) is the fallback. A runtime instantiate probe chooses. It runs on the main thread at 120 Hz. | UE5.0–5.8 has no web export. Pixel Streaming needs a GPU server and WebRTC, both blocked by the CSP. Chaos is not an aircraft FDM. Epic's flight plugin is JSBSim. Hybrid-B gives 161/161 identical metrics under a no-eval CSP (research/physics). |
| Graphics API | WebGPU/TSL, WebGL2 | **WebGL2: three.js 0.186.1 pinned, `WebGLRenderer` + GLSL.** WebGPU is a possible later opt-in and is not built in v3. | WebGPU headless canvas presentation crashes, and r186 breaks on Chrome 141 (`swizzle`). It is unverified in the artifact iframe. It is not faster in SwiftShader: raymarch is about 2× slower (research/rendering). |
| Depth | log depth, reversed-Z | **Reversed-Z with `DEPTH32F`** (`reversedDepthBuffer:true`, `EXT_clip_control`). The fallback is `logarithmicDepthBuffer`. Both paths are smoke-tested. | three r186 supports it, and SwiftShader exposes `EXT_clip_control`. Reversed-Z keeps early-Z; log depth writes `gl_FragDepth`. |
| Ground texturing | node-bound pages, page-table virtual texture (VT), runtime synthesis | **Page-table VT** with CPU-side deterministic page selection. Pages are 256² with an 8 px gutter on each side. Node-bound pages are the plan-B design (§14.2). | Recommended by research/rendering. It decouples imagery resolution from terrain triangles, which are SwiftShader's cost. It provides `sf_groundAlbedo()` for roofs and the map. |
| Imagery sources | S2 super-resolution, pan-sharpening, EV×LiDAR hybrid, EV colour-matched, ERI, class synthesis | **Per-page ranking: ERI > EV colour-matched > SYNTH (no baked shadows) > S2★.** Vector airport markings go on top. | research/imagery metrics. Super-resolution hallucinates, pan-sharpening looks painterly, hybrids speckle. |
| City | Overture prisms, DSM skin, per-building TIN, tiers + planes | **LiDAR level-split tiers + RANSAC roof planes + ~40 landmark roof TINs + LiDAR trees.** Facades use a mipmapped texture array. | 86% of roof cells within 2 m at about 80 KB/km². A DSM skin would be about 500 MB (research/city). |
| Clouds | noise-only Nubis, impostors, voxel SDF | **Voxel SDF envelope + noise detail.** User mode renders at half resolution with temporal reprojection. QA renders one deterministic frame. | 0.6–1.1 s against 2.4–3.0 s at 640×360 in SwiftShader, and the cauliflower look (research/rendering §3). |
| Marine layer | cumuliform clouds, separate deck | **A flat deck layer ("Karl") marched in the same pass.** | It fixes MSFS's cauliflower overcast (E3). |
| Water reflection | SSR, planar, probe | **Planar reflection of a proxy layer on high and ultra; a probe on medium.** | SSR cuts off at the frame edge (F3, an MSFS flaw). |
| Binary packaging | raw `.bin`, KTX2/Basis, PNG container | **SFPK: a grey 8-bit PNG container with CRC.** It is parsed by hand and inflated with `DecompressionStream`; fflate is the fallback. | Only standard media types can be published. Canvas decoding corrupts bytes. No wasm decoders are allowed. |
| Workers | module workers, classic workers | **Classic blob workers built from bundled IIFE strings, with a time-sliced main-thread shim as fallback.** | blob workers pass a strict CSP. Module workers cannot resolve imports from blob URLs. |
| Asset base | `document.baseURI`, `import.meta.url` | **`new URL('.', import.meta.url)` of `app.js`, with `document.baseURI` as fallback.** | The page is wrapped in a foreign skeleton. |
| QA | full-app frames over rAF | **QA mode:** no rAF, renderless settle, one deterministic frame at the **high** preset, and depth and ID export. | v2 took 602 s per shot. The fixes took it to about 60–70 s (research/rendering §6). |
| Default spawn | 28R, 01R | **KSFO 01R, C172P.** | This matches card S1 and SFO's real departure flow. |

### 2.2 The MSFS TOP-10, mapped to techniques

The ranking is from research/msfs.

1. **Ground.** The imagery VT is composed per page from:
   - ERI 0.25/0.5 m;
   - EV colour-matched at 1 m, registered to LiDAR, with lean handling;
   - SYNTH with no baked shadows;
   - S2★ colour-anchored to ERI.

   On top of the imagery go apt.dat vector markings and procedural detail materials. The LiDAR city is registered to the same frame (§8.2, §8.5).
2. **Sky.** Voxel cumulus with self-shadowing, flat bases, cloud shadows and a weather map (§8.4).
3. **Aerial perspective.** Hillaire LUTs plus froxel aerial perspective (AP) applied to everything, including clouds and water (§7.8).
4. **Time-of-day light.** Photometric sun and sky, 4 shadow cascades to 8 km, eye adaptation, bloom and ACES (§7.6–7.9).
5. **Landmarks.** Hand-built parametric models at real scale and colour (§8.7).
6. **Water.** FFT waves, Fresnel reflection, a filtered glitter path, planar reflection and light streaks (§8.3).
7. **Night carpet.** Energy-conserving candela sprites, coherent lit windows, lamp lightmaps, beacons, runway lights and traffic streams (§7.10, §8.6, §8.8, §8.12).
8. **Cockpit.** PBR, live displays, AO-baked FlightGear models (§8.10).
9. **Cameras.** Cockpit, orbit, drone, showcase and tower, all with spring inertia (§8.11).
10. **UI.** Dark translucent panels, an auto-hiding toolbar, a text HUD, `V` to hide all UI (§8.11).

### 2.3 Must-fix ledger (judges' items and where each is closed)

| # | Must-fix item | Closed in |
|---|---|---|
| 1 | Visible stars ≤ 300 (A6) | Magnitude limit set by skyglow and extinction, with a gated count (§7.8). |
| 2 | Magnetic variation 13.5° E everywhere | `data/world.json`: `magVarDeg: 13.5` (§4.5). |
| 3 | QA must render what users get | The QA preset equals **high** apart from temporal effects. `budget.mjs` counts high and medium on 8 poses (§7.13, §12.5). |
| 4 | Every NEW technique flag-gated with a fallback | §14.1. |
| 5 | Download ≤ 225 MB and ≤ 250 files | §11.1 (gate). |
| 6 | Asset base from `import.meta.url`; artifact simulator | §6.6, §12.4. |
| 7 | KSFO apt.dat facts verified by parsing | §8.8 (parsed 2026-10-04). |
| 8 | Role consistency (water) | W owns water (§5.1). |
| 9 | Intermediate milestone publishes | M1 and M2 (PLAN §2). |
| 10 | Per-module redesign ladder | §14.2. |
| 11 | Reversed-Z primary, log depth as fallback | §7.5. |
| 12 | One table for file counts and preload, enforced by the build | §11.1. |
| 13 | No numeric data through `createImageBitmap` or canvas | §9.1 rule D1. |
| 14 | CRC and payload length in the container, with a corruption test | §9.1. |
| 15 | Context loss, safe mode, tested in E2E | §6.11, §12.4. |
| 16 | Classic workers primary, with a shim | §6.7. |
| 17 | Tree impostors baked offline | §8.6. |
| 18 | KSFO row-15 startup locations used for gate spawns | §8.8, §8.9. |
| 19 | Audio as MP3 | §9.10. |
| 20 | QA cost re-measured early; caster culling per chunk | PLAN K0b and R1; §7.7. |
| 21 | Minimal traffic light streams are MUST | §8.12. |

---

## 3. Constraints and the binding rules that follow

| Measured constraint | Binding rule |
|---|---|
| SwiftShader is vertex-bound at about 0.3–1.5 M triangles/s. With heavy shaders it was about 0.28 M/s (v2: 3.2 M triangles took 11.5 s). Raymarch cost is linear in pixels. | The **high** preset (which QA renders) caps submitted triangles at **≤ 4.0 M per frame including shadow and reflection passes**, and draws at ≤ 700. Shadow casters are culled per cascade, per chunk of ≤ 256 m, and use LOD proxies. |
| Headless Chrome stops delivering rAF after multi-second frames. | Boot and QA never await rAF or timers. In QA, the harness drives frames (`__sim.render`). |
| v2 coupled streaming to rendering (414 s of a 602 s shot). | Streaming uses `request`/`pump`/`pending`. `__sim.settle()` runs without rendering. No LOD or streaming decision may live in `onBeforeRender`. |
| The artifact CSP blocks the network. Wasm and the exact CSP are unknown. Only standard media types may be published. Limits: ≤ 15 MB per file; ≤ 64 MB and ≤ 255 files per publish; ≤ 256 MB and ≤ 511 files per version. | Bundle everything. Binaries go in SFPK PNGs. Probe for wasm and fall back to JS; no other wasm is used. Budget ≤ 225 MB, ≤ 250 files and ≤ 14.0 MB per file. Publish in ≤ 4 batches of ≤ 60 MB. A missing file degrades the app; it does not break it. |
| The usage allowance kills agents after about 1–3 h, it resets every 5 h, and at most 2 agents run at once. | Sessions last ≤ 70 min. Agents checkpoint to disk at least every 20 min. Steps are idempotent. Long jobs run detached. Only ops agents commit. |
| The machine has 4 cores, 15 GB RAM, about 20 GB free disk and no GPU. | At most 2 browsers machine-wide (flock). Background jobs run under `nice -n 15` with ≤ 2 workers and ≤ 2.5 GB RSS each. Disk caps are in §10.3. Raw downloads are deleted after validation. |
| Built from scratch. | Never copy v2 code from git history (`527b0be`) or from the research copies of v2 (`research/physics/build/{build-jsbsim.sh,jsbsim_bind.cpp}`, `research/rendering/v2/`). The v3 prototypes listed in §15.9 may be promoted. |

---

## 4. World frame, units, conventions

### 4.1 Projection
- `TM = "+proj=tmerc +lat_0=37.725 +lon_0=-122.38 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m +no_defs"`.
- Geographic inputs are WGS84 lat/lon. NAD83 sources are treated as WGS84 with no datum shift: the shift here is under 1.5 m, and the residual is absorbed by registration to the LiDAR frame (§8.2).
- `src/core/geo.js` (K) implements the 6th-order Krüger series, forward and inverse. `tools/pipelines/common/tm.py` (G) uses pyproj. They must agree to ≤ 1 mm over 2,000 random points within ±330 km. This is a unit test, using vectors in `tests/vectors/geo.json`.
- **The planimetric reference is the LiDAR raster frame** (§8.5). Overture footprints and imagery are registered to it.

### 4.2 Render frame (three.js world)
- +X = east (TM easting); +Y = up, in metres NAVD88 (≈ MSL); +Z = south (Z = −TM northing). The origin is TM (0, 0) at height 0.
- Every height uses NAVD88 metres: terrain, buildings, bridges, lights, clouds and the JSBSim ground. Ellipsoidal sources are corrected with GEOID18 (about −32 m) inside the pipelines.
- `WATER_Y` is local mean sea level, ≈ +0.93 m NAVD88 at NOAA station 9414290. G confirms it and writes it to `data/world.json`. Water surfaces are drawn at `WATER_Y`; lakes are drawn at their own levels (§8.3).
- Body frame for models and cameras: +X right wing, +Y up, −Z forward.

### 4.3 Earth curvature
- Every world vertex shader applies the camera-relative drop `y -= (dx*dx + dz*dz) / (2.0 * 6371000.0)`, where dx and dz are relative to the camera. This uses one GLSL function, `sf_curvature()` (R).
- It applies to terrain, water, city, trees, landmarks, airport, sprites, lines, traffic, shadow and reflection passes.
- Clouds and the atmosphere use a sphere of R = 6,371,000 m centred at (camX, −R, camZ). The Hillaire LUTs use the same radius.
- The drop is 31 m at 20 km and 5.4 km at 262 km. The TM scale error at the edge is 0.08%.
- Physics and the data pipelines stay in flat TM, plus JSBSim's geodesy. Near the aircraft the curvature effect is ≤ 0.08 m at 1 km.

### 4.4 Quadtree (one addressing scheme for every layer)
- The root is a square of side 524,288 m (half-size H = 262,144 m).
- Tile `(L, tx, ty)` has size `S = 524288 / 2^L`. Its west edge is `x0 = −H + tx·S` and its north edge is `z0 = −H + ty·S`, so tx runs east and ty runs south. Images are north-up, with row 0 at z0.
- Heights: 257² samples per tile, at spacing `S/256`.
- Imagery VT pages: 256² texels plus an 8 px gutter on each side (272²), at texel size `S/256`.
- Surface VT pages: 128² plus a 4 px gutter (136²), at texel `S/128`.
- **The same `(L, tx, ty)` covers the same ground in every layer.**
- Key encoding: `key = (L << 26) | (tx << 13) | ty`, a u32, for L ≤ 13.

| L | tile size | height spacing | imagery texel | surface texel | used for |
|---|---|---|---|---|---|
| 0–5 | 524–16 km | 2048–64 m | 2048–64 m | – | horizon to ±262 km (Sierra, Farallones) |
| 6 | 8 km | 32 m | 32 m | 64 m | core ±65 km |
| 7 | 4 km | 16 m | 16 m | 32 m | core ±65 km |
| 8 | 2 km | 8 m | 8 m (S2★ max) | 16 m | land within ±25 km |
| 9 | 1 km | 4 m | 4 m | 8 m | **city tile unit**; SF and airport heights |
| 10 | 512 m | 2 m | 2 m | 4 m (surface max) | SFO and OAK height windows |
| 11 | 256 m | – | 1 m | – | EV, SYNTH |
| 12 | 128 m | – | 0.5 m | – | ERI strip |
| 13 | 64 m | – | 0.25 m | – | ERI showcase (optional) |

### 4.5 Headings, time, sun
- **Headings are true** everywhere internally. Magnetic = true − **13.5°**, from `data/world.json` `magVarDeg`. This value matches the KSFO runway designators and the charted ILS courses: 01R is 027.8° true, which is "1R".
- The magnetic heading is used for the HDG display, the autopilot HDG mode and ILS courses.
- Simulation time is local SF time (`America/Los_Angeles`). DST comes from a fixed rule table: PDT from the second Sunday of March to the first Sunday of November.
- Sun and moon positions use NOAA/Meeus (accuracy ≤ 0.02°). They are computed by R from `engine.time.date`.

### 4.6 Units
- Internally everything is SI: m, s, kg, rad. The UI converts to kt, ft, fpm and °M.
- Photometric quantities:
  - luminous intensity in cd (point lights);
  - luminance in cd/m² (emissive surfaces, sky);
  - illuminance in lux.
- Scene radiance is stored as cd/m² × `uPreExposure` (§7.6).

### 4.7 Precision rules (no jitter at ±262 km)
- JS holds every tile and object origin as a float64 `Object3D.position`. three computes `modelViewMatrix` in float64 on the CPU.
- Vertex attributes are tile-local floats, ≤ 2 km in magnitude.
- Noise, detail and procedural lookups never use absolute world coordinates in float32. Use tile-local coordinates, or `fract((local + originModPeriod)/period)`, where `originModPeriod` is computed in float64 on the CPU.
- Camera-relative distances (curvature, AP) are computed from `(worldPos − uCamPos)` with a hi/lo split `uCamPosHi`/`uCamPosLo` when far from the origin.

### 4.8 Physics coupling
- JSBSim works in WGS84 geodetic coordinates with altitude in NAVD88 metres.
- P converts between JSBSim and TM through `geo.js` and applies no curvature.
- The ground callback is answered from the same height data the renderer draws near the aircraft (§6.9).

---

## 5. Roles, ownership, repository layout

### 5.1 Roles
Each role is one kind of agent. Every task belongs to exactly one role.

| ID | Role | Short description |
|---|---|---|
| K | Kernel and delivery | Core runtime, assets and SFPK, workers, streaming, world registry, QA runtime API and harness tools, build, serve, publish plan, ops scripts, fixtures, integration glue (`src/main.js`, `src/systems.js`) |
| Q | QA and adversarial review | Scenario cards, gate specs, metrics, the best-version store, reviews, issues. Never edits product code. |
| R | Render core | Pipeline, atmosphere, sky, stars, sun and moon, lighting, shadows, IBL, post, material patching, SpriteLights, ThinLines, the program cap |
| G | Geodata | Pipeline common library, background jobs, terrain heights, water and shore masks, the LiDAR raster store, airport base JSON, `world.json` |
| V | Imagery | S2★, EV, ERI, SYNTH, the page composer, pyramids, imagery and surface VT packs, the map mosaic |
| T | Terrain renderer | CDLOD, height pages, the VT runtime (albedo and surface), detail materials, the ground API, horizon |
| W | Water | FFT ocean, Bay and lakes, shoreline, reflections, glitter, light streaks |
| S | Sky volumes | Cumulus, Karl the Fog, stratus, cirrus, cloud shadows, the weather system, wind |
| C | City data | Overture and LiDAR pipeline: tiers, roofs, boxes, landmark TINs, trees, roads, lamps, beacons, periphery |
| B | City renderer | Buildings, facades, roofs, HLOD, trees and impostors, night windows, lamp sprites, lightmaps, colliders |
| L | Landmarks | GGB, Bay Bridge and the Bay Lights, towers, Alcatraz, other bridges; decks, colliders, exclusions |
| A | Airports | KSFO (full), KOAK, small fields: pavement, markings, lights, PAPI, signs, structures, parked aircraft, physics surfaces |
| P | Physics | JSBSim builds and binding, the FDM runtime, aircraft configs, controls, assists, autopilot, crash, spawns |
| M | Aircraft models | The FlightGear-to-GLB converter, C172P, A320, F-16, AI airliners, cockpits and displays, aircraft lights |
| U | UI, cameras, input, audio | Menus, panels, the HUD, the VFR map, i18n EN/TR, the camera rig, input devices, audio |
| X | Traffic | Cars and light streams, AI airliners, boats |

The **lead** is the main session, not a role. It runs the workflows, edits `ARCHITECTURE.md` and `PLAN.md`, publishes artifacts and talks to the user.

An **ops** agent is the orchestrator's low-effort helper. It runs gates, commits and reverts. It never edits product files.

### 5.2 Repository layout and ownership
The repository is `/home/user/coding-experiments`, branch `claude/quirky-pascal-9eqwaq`. The app lives in `sfsim/`; every path below is relative to `sfsim/`.

```
ARCHITECTURE.md PLAN.md                    lead only
README.md CREDITS.md index.html package.json package-lock.json .gitignore      K
src/main.js src/systems.js                 K   boot orchestration, static system registry
src/core/                                  K   engine loop clock scheduler events settings presets probes geo
                                               rng log net assets stream workers-pool world time qa selftest errors
src/data/sfpk.js src/data/index-reader.js  K   container + generic sorted-key index reader
src/data/terrain.js                        G   med16 decoder (pure ESM, Node+worker safe)
src/data/vt-index.js                       V   imagery/surface index helpers (pure ESM)
src/data/city.js                           C   SFC1 decoder (pure ESM)
src/workers/                               K   pool, entry.js (imports each module's worker.js handlers)
src/render/                                R   index.js pipeline/ passes/ atmosphere/ astro.js stars/ lighting/
                                               shadows/ ibl/ post/ materials/ glsl/ sprites/ lines/ zoo.js
src/terrain/                               T   index.js cdlod/ heights/ vt/ detail/ ground.js worker.js shaders/
src/water/                                 W   index.js fft/ ocean/ lakes/ shore/ reflection/ shaders/
src/sky/                                   S   index.js clouds/ fog/ cirrus/ cloudShadow/ weather.js wind.js worker.js shaders/
src/city/                                  B   index.js tiles.js buildings/ facades/ roofs/ hlod/ trees/ night/ worker.js shaders/
src/landmarks/                             L   index.js loader.js lights/ colliders.js
src/airport/                               A   index.js pavement/ markings/ lights/ signs/ structures/ surfaces.js
src/flight/                                P   index.js fdm/(probe loader binding) aircraft/ controls/ assists/
                                               autopilot/ crash.js spawns.js state.js
src/models/                                M   index.js loader.js fgprops.js anim.js lights.js cockpits/(c172 a320 f16)
src/camera/ src/ui/ src/input/ src/audio/ src/i18n/      U
src/traffic/                               X   index.js cars/ air/ boats/ worker.js
tools/build.mjs tools/serve.mjs tools/publish-plan.mjs   K
tools/qa/*.mjs tools/qa/lib/               K   shot settle suite gate budget timeline csp-matrix artifact-sim e2e contact
tools/qa/scenarios/ tools/qa/gates/ tools/qa/metrics/    Q
tools/ops/                                 K   owners.json check-ownership.sh changed.sh commit.sh revert.sh push.sh
                                               state.mjs trailer.txt (content supplied by the lead)
tools/fixtures/ fixtures/                  K   synthetic packs in real formats (Phase 0)
tools/jobs/                                G   run.sh status.sh stop.sh diskguard.sh
tools/pipelines/common/                    G   tm.py sfpk.py tiling.py stamps.py heights.py aptdat.py raster.py
tools/pipelines/{terrain,masks,airport,lidar}/          G
tools/pipelines/{imagery,surface}/         V
tools/pipelines/detail/                    T
tools/pipelines/water/                     W   (foam/normal textures)
tools/pipelines/{clouds,fogflow}/          S
tools/pipelines/city/                      C
tools/pipelines/{facades,trees}/           B   (facade array, impostor baking via headless page)
tools/pipelines/landmarks/                 L   parametric Node generators -> GLB
tools/pipelines/airportgen/                A
tools/pipelines/models/                    M   fg2glb.py + AO bake
tools/pipelines/{audio,ui}/                U
tools/pipelines/stars/                     R
tools/pipelines/traffic/                   X
tools/fdm/                                 P   bind/jsbsim_bind.cpp build-wasm.sh build-js.sh compile.sh link-js.sh
                                               depth.mjs flight-suite.mjs csp-run.mjs
data/terrain/ data/water/ data/world.json  G
data/imagery/ data/surface/                V
data/textures/detail*                      T
data/textures/water*                       W
data/clouds/                               S
data/sky/                                  R
data/city/                                 C
data/textures/{facades,trees}*             B
data/landmarks/                            L
data/airport/                              A
data/fdm/                                  P
data/models/                               M
data/audio/ data/ui/                       U
data/traffic/                              X
tests/<role>/                              each role's unit tests (node --test / pytest-style python)
tests/vectors/                             K (geo, sfpk cross-language vectors); exception: G writes tests/vectors/sfpk_py.png
docs/agents/<ID>.md                        each role (status, Resume, API, requests, credits)
docs/issues/ docs/reviews/                 Q
qa/best/ qa/history/                       Q (committed, small JSON)
qa/out/ dist/ node_modules/                git-ignored outputs
```

### 5.3 Ownership rules
- An agent creates, edits or deletes only paths its role owns.
- Exception: K's Phase-0 stubs. K writes a stub `src/<module>/index.js` (and `worker.js`) for every role. Each stub carries the header `// OWNER: <ID> (stub by K0)`. The owner takes the file over in its first task.
- `tools/ops/owners.json` (K) maps role → path globs. It is the machine-readable form of §5.2. `tools/ops/check-ownership.sh <ID>` fails a gate if any modified or untracked path is outside the role's globs. A role's own untracked `data/` outputs are allowed.
- You need something from another module: add a `REQ-<ID>-<n>` under "Requests" in your `docs/agents/<ID>.md`, and shim it inside your own module. The lead or Q routes the request to the owner's next task.
- Generated runtime data is written into `data/<kind>/` in the repo. It is committed only at milestones (`commit.sh --with-data`). Between milestones it stays untracked on disk.

---

## 6. Runtime architecture (K owns core; every module plugs in)

### 6.1 Boot sequence
No boot step awaits `requestAnimationFrame` or a timer.

1. **Probes** (`src/core/probes.js`) produce `engine.caps`.
   - Required: WebGL2. Without it, show a friendly message.
   - Graphics capabilities detected: `EXT_color_buffer_float`, `EXT_float_blend`, `EXT_clip_control`, `EXT_texture_filter_anisotropic`, `EXT_disjoint_timer_query_webgl2`, `WEBGL_multi_draw`, `KHR_parallel_shader_compile`, `MAX_ARRAY_TEXTURE_LAYERS`, `MAX_3D_TEXTURE_SIZE`, `MAX_TEXTURE_SIZE`.
   - Wasm probe: `WebAssembly.instantiate(new Uint8Array([0,97,115,109,1,0,0,0]))` inside try/catch.
   - Platform features: `DecompressionStream`, WebP decode, `OffscreenCanvas` in a worker, a blob-worker self-test, storage, pointer lock, fullscreen, `deviceMemory`, `hardwareConcurrency`.
2. **Preset choice.** The first available source wins:
   1. a stored setting (`localStorage`, wrapped in try/catch);
   2. `?quality=`;
   3. automatic choice: a GPU-string heuristic plus a 2 s micro-benchmark in user mode.

   QA always uses `qa`.
3. **Renderer.** `render.createRenderer(canvas, caps, settings)` (R) returns the three `WebGLRenderer`.
4. **Data.** Load `data/manifest.json`, `data/world.json` and the indices. Then download the preload set (§11.1) with a progress bar. Base levels are pinned and never evicted.
5. **Systems.** `create()` each system in the order of `src/systems.js`, with a **20 s timeout** each and isolation.
   - A system that throws or times out becomes `null`.
   - In user mode the failure goes to `engine.warn`. In QA it goes to `engine.errors`, which fails the run.
6. **Precompile.** `engine.render.precompile()` compiles every registered program via `compileAsync` from a hidden material zoo (§7.12).
7. **Ready.** In user mode, show the menu. In QA, set `__sim.ready = true`.
8. **`startFlight(opts)`**:
   1. `flight.spawn`;
   2. `ground.ensure(spawn, 3000)`;
   3. FDM load and trim;
   4. a renderless settle around the spawn (≤ 5 s in user mode; until `pending()==0` in QA);
   5. fade in.

**Loop modes:**
- `raf` (user). A watchdog switches to `setTimeout(16)` if rAF stalls for more than 1 s while the page is visible.
- `timeout`.
- `manual` (QA). The harness calls `engine.frame()`.

### 6.2 Engine object and system interface
```js
// src/core/engine.js (K)
export const ORDER = { INPUT:0, FLIGHT:100, MODELS:200, CAMERA:300, ENV:400, STREAM:450,
                       WORLD:500, EFFECTS:600, TRAFFIC:650, AUDIO:700, UI:800 };
engine = {
  version, caps, params /* URLSearchParams */, settings, events, log, errors: [], warnings: [],
  canvas, renderer, scene, camera,              // camera = the one render camera, posed by U's rig
  time: { sim, wall, frame, dt, fixedDt: 1/120, alpha, date /* sim Date */, timeScale, paused,
          setDate(d), setScale(s) },
  scheduler, net, workers, stream, world, rng,  // K
  render, env, uniforms,                        // R (S writes env.weather/env.wind/env.cloudShadow)
  ground, water, weather, city, landmarks, airport, flight, models,
  input, cameraRig, ui, audio, traffic, qa,     // owned by T W S B L A P M U U U U X K
  add(system), get(name), start(), stop(), frame(nowMs), warn(msg, data)
};
// every module: src/<module>/index.js
export async function create(engine, { onProgress }) { /* -> System | null; must not throw on missing data */ }
System = {
  name, order,
  fixedUpdate?(dt, simTime),        // 120 Hz, physics-coupled things only
  update?(dt, t),                   // streaming requests, LOD/page selection, animation (NEVER draw here)
  prepareFrame?(ctx),               // culling, uniform updates, instance buffers; ctx = {camera, frame}
  pending?(),                       // outstanding async work: requests + decodes + uploads + builds
  stats?(),                         // {tris, draws, bytesGPU, ...} for budgets
  onResize?(w, h, dpr), onSettings?(key, value), onGpuReset?(), dispose?()
};
```
- Exceptions thrown inside a system's hooks are caught and pushed to `engine.errors` as `{system, hook, message, stack}`.
- A system that throws on 3 consecutive frames is disabled and reported.

### 6.3 Frame order
`engine.frame(nowMs)` runs these steps in order:
1. Input.
2. `fixedUpdate` × n at 120 Hz, with an accumulator. At most 8 steps per frame; beyond that the sim slows down and shows a toast.
3. `update` for every system, in `ORDER`.
4. `stream.pump(budgetMs)` (uploads ≤ 2.5 ms, builds ≤ 2 ms).
5. `prepareFrame`.
6. The render pipeline (R).
7. UI.

`time.alpha` interpolates render poses between physics steps. Main-thread JS budget: ≤ 6 ms per frame on the reference machine. After load, no task may exceed 30 ms; a `PerformanceObserver` long-task monitor reports offenders.

### 6.4 Events, env, uniforms
- **Events** (`engine.events.on/off/emit`): `settings resize pause resume ready spawn aircraftLoaded timeOfDay weather view crash reset toast gpuReset qualityChanged uiHidden`.
- **`engine.env`.** R writes everything except the weather fields, which S writes. Everyone may read it.
  ```
  date, sunDir, moonDir (world unit vectors), sunElevationDeg, sunAzimuthDeg, moonPhase,
  sunIlluminanceLux, sunDiscLuminance, skyIlluminanceLux, skySH (Float32Array 27, linear RGB, cd/m²),
  exposureEV100, preExposure, nightFactor (0 day … 1 night),
  weather {preset, seed, layers:[{type, coverage, baseM, topM}], visibilityM, fog {topM, baseM, density},
           turbulence}, wind {fromDeg, speedMS, gustMS, vec (Vector3, air motion)},     // S
  cloudShadow {tex, matrix} | null (S), terrainShadow {tex, matrix} | null (R, upgrade),
  waterY, magVarDeg
  ```
- **`engine.uniforms`** (R) are shared `{value}` objects. Every patched material and every sf ShaderMaterial uses them by reference:
  `uCamPos uCamPosHi uCamPosLo uTime uFrame uJitter uViewProj uPrevViewProj uSunDir uSunIlluminance uSkySH uPreExposure uTransmittanceLUT uSkyViewLUT uAPVolume uAPParams uCloudShadowTex uCloudShadowMat uTerrainShadowTex uTerrainShadowMat uEarthR uWaterY uNight uResolution`.
  No module creates its own copy of these quantities.

### 6.5 Settings
`engine.settings.get(key)` and `set(key, value)` emit `settings` events. The keys are:
- **Quality:** `quality` (low, medium, high, ultra, qa), `renderScale`, `drs`, `aa`, `shadows`, `vtLayers`, `clouds`, `water`, `cityRadius`, `trees`, `ao`, `traffic`, `lightsDensity`.
- **User:** `language` (en, tr), `units`, `invertPitch`, `mouseSensitivity`, `volume`, `showHud`, `headMotion`, `assists.*`.

The preset tables are in §7.13. Persistence is a `localStorage` wrapper that degrades to memory.

### 6.6 Assets and net (`src/core/net.js`, `assets.js`)
- **Base URL:** `BASE = new URL('.', import.meta.url)`, the location of `app.js`. If that fails, use `document.baseURI`. Every asset path is relative to BASE. Workers receive absolute URLs.
- **Calls:**
  - `net.url(path)`;
  - `net.fetchBytes(path, {priority})`;
  - `net.fetchJSON(path)`;
  - `net.openPack(path) → Pack {header, has(key), entry(key) → {bytes, codec, meta}}` (§9.1).
- **Behaviour:**
  - A pack is fetched whole, CRC-checked, and its IDAT inflated once. The pixel bytes are cached in an LRU of compressed packs: 256 MB on high and ultra, 128 MB on medium and low. Entries are decoded on demand in workers.
  - At most 4 fetches are in flight. Requests are deduplicated. Priority classes follow §6.8.
  - **No HTTP Range requests and no service worker.**
- **Missing data is normal.** A 404 or a CRC failure marks the pack missing and the requester falls back to the parent level, with `engine.warn`. In QA, any missing pack that the manifest lists is a gate failure.

### 6.7 Workers (`src/workers/`)
- The pool holds `min(3, hardwareConcurrency − 1)` **classic** workers. Each is created from a blob URL of one bundled IIFE string, built at build time by esbuild and embedded in `app.js`.
- `src/workers/entry.js` (K) imports `handlers` from each `src/<module>/worker.js` (owned by the module).
- A worker module may import only:
  - `src/data/*`;
  - its own worker-safe files;
  - `earcut` and `fflate`.

  No three.js and no DOM.
- **API:** `engine.workers.run(job, payload, transfer[]) → Promise<result>`. Jobs: `inflate`, `terrain.decode`, `vt.decodePage` (WebP → RGBA plus sRGB-correct mips 0–4), `surface.decodePage`, `city.buildTile`, `city.lightmap`, `sky.cloudShadow` (optional), `traffic.paths`, `generic`.
- **Fallback:** if a worker cannot be created or fails its self-test (decoding a 1×1 WebP and a tiny SFPK), the same handlers run on the main thread, time-sliced through `MessageChannel` in ≤ 8 ms slices.

### 6.8 Streaming and settle
- **Request:** `engine.stream.request({key, priority, bytes, load: async () => result, onReady(result)})`. Requests are deduplicated by key. Priority classes:
  - **0:** physics-critical. Finest heights within 3 km of the aircraft.
  - **1:** visible at the needed level.
  - **2:** visible at a coarser level.
  - **3:** prefetch along the velocity vector, 30 s ahead.
- `engine.stream.pump(budgetMs)` performs main-thread completions and GPU uploads within the budget. Upload budgets: ≤ 8 VT pages per frame on high; unlimited during settle.
- **Rules:**
  - Page, tile and LOD selection run only in `update()` or `prepareFrame()`, never in `onBeforeRender`.
  - An ancestor is never evicted while a visible descendant is not yet resident.
  - Every system reports `pending()`.
- **`settle({maxMs, sleepMs})`** (QA and spawn) loops:
  1. `update()` and `prepareFrame()` for every system, with `renderer.render` stubbed out (GPU uploads still run);
  2. yield `sleepMs` (default 150 ms) to the workers;
  3. repeat until `Σ pending() == 0` and the precompile has finished, or until `maxMs`.

  It returns `{ms, rounds, pending}`.

### 6.9 World registry and ground (`engine.world`: K core; `engine.ground`: T)
```js
world.setGroundProvider(fn)                  // T: fn(x, z, out) fills {h, nx, ny, nz, classId, water}
world.addSurface({id, kind /* runway|taxiway|apron|helipad|deck|roof */, polygon /* [[x,z],…] TM */,
                  plane /* {a,b,c}: h = a·x + b·z + c */ | heightFn, friction:{static, rolling},
                  bump, solid:true}) -> handle;      world.removeSurface(handle)
world.addCollider({id, kind /* obb|sphere|capsule|prism */, …}) / world.addColliderProvider(fn)
world.addExclusion({id, polygon | circle, kinds:['buildings','trees','lamps','traffic']})   // B, X honour
world.getGround(x, z, refY, out) -> {h, nx, ny, nz, staticF, rollingF, bump, solid, type, surfaceId}
world.raycast(origin, dir, maxDist) -> {t, point, normal, kind} | null
world.collide(sphere /* {x,y,z,r} */, out[]) -> hits   // crash detection (P), camera clamp (U)
```
- **Ground precedence:**
  1. airport surfaces (A; exact planes);
  2. bridge decks (L);
  3. roofs (B; optional);
  4. terrain (T; bilinear on the finest resident CPU tile);
  5. water: `solid = 0` where the surface class is water and h < `WATER_Y`, with friction 0.05.
- **`engine.ground` (T):**
  - `heightAt(x, z)`: synchronous, finest resident tile, bilinear.
  - `sample(x, z, out)`: height, normal, class, water fraction, friction.
  - `ensure(x, z, radiusM) → Promise`: forces the finest heights to be resident.
  - `glsl`: the chunk providing `sf_groundAlbedo(xz, dPdx, dPdy)` and `sf_surface(xz)`.
  - `uniforms`, `pending()`.
- **Physics agreement:** within 3 km of the aircraft the finest heights are pinned. The rendered surface and `getGround` agree to **≤ 5 cm**. On airport pavement both use A's planes.

### 6.10 Cross-module runtime contracts
- **`engine.flight` (P)**:
  - `aircraft {id, name, config}`, `state`, `props`;
  - `spawn(id | {lat, lon, altM, hdgTrue, speedKt, onGround})`, `reset()`, `setAircraft(id)`, `setPaused(bool)`.
  - `state` is updated each step and interpolated for rendering. It contains:
    - position: `lat, lon, altMSL, x, y, z, quat (body→world), euler {phi, theta, psi}`;
    - motion: `vWorld, tasMS, iasKt, gsKt, mach, vsFpm, aoaDeg, betaDeg, gLoad, agl, onGround`;
    - gear and surfaces: `gear[] {posNorm, wow, compressM}`, `flapsNorm, spoilersNorm, surfaces {aileronL, aileronR, elevator, rudder, …}`;
    - engines: `engines[] {running, rpm, n1, n2, egt, ffPph, thrustLbf, throttle}`;
    - `lights {nav, beacon, strobe, landing, taxi, logo, wing, panel, dome}`;
    - `controls {…}`, `ap {on, mode, hdgMag, altFt, vsFpm}`, `crash`.
  - `props.get(path)` and `props.set(path, v)` emulate FlightGear properties for M's animations.
  - P finalises the field list in `docs/agents/P.md`. M and U read only these fields.
- **`engine.input` (U)**:
  - `axes {pitch, roll, yaw, throttle, brakeL, brakeR, mixture, propPitch}`, all in [−1, 1] or [0, 1];
  - `buttons`, `on(action, fn)`, `device`.
  - Actions include `gear flapsUp flapsDown spoilers parkingBrake view* hideUi pause apToggle lights*`.
  - P's control laws read the axes. U owns the bindings.
- **`engine.cameraRig` (U)**:
  - `setMode('cockpit'|'orbit'|'drone'|'showcase'|'tower'|'qa', opts)`;
  - `setPose({x, y, z} | {lat, lon, altM | agl}, hdg, pitch, roll, fovH)`;
  - `slots`.
  - The rig keeps the camera ≥ 2 m AGL, using `world.raycast` and `ground.heightAt`.
- **`engine.weather` (S)**: `set(preset | params, {transitionS})`, `get()`, `presets`. Presets are `clear few scattered broken overcast karl karl-high golden-haze`.
- **`engine.time` (K)**: `setDate`, `setScale`. Changes emit `timeOfDay`.
- **`engine.ui` (U)**: `toast`, `loading(p)`, `hidden`, `menu`.
- **`engine.audio` (U)**: `play(name, opts)`. Loops are driven from `flight.state`.
- **`engine.airport` (A)**: `get(icao)` returns runways, PAPI and stands.
- **`engine.landmarks` (L)**: `list()` returns targets for the showcase and tower cameras.
- **Spawns** resolve from `data/world.json` (G), which holds KSFO and KOAK runway ends and row-15 startup locations. This lets P spawn without A's runtime being loaded.

### 6.11 Robustness in the artifact host (all mandatory)
- **CSP-safe code:** no `eval`, no `new Function`, no string timers, no inline handlers, no external URLs. The build greps for these (§12.4).
- **Styles:**
  - The page ships an inline `<style>`, which worked in v2.
  - It also ships a constructed `CSSStyleSheet` fallback, used when a sentinel CSS variable is missing.
  - Dynamic styling is done only through the CSSOM: no `style=` in HTML strings and no injected `<style>` elements.
- **FDM loading:** probe for wasm and use `jsbsim.wasm` from its SFPK. Otherwise `import(new URL('data/fdm/jsbsim-js.js', BASE))`. If that throws, fetch the file, make a blob URL and `import()` that.
- **Browser features:**
  - A click-to-fly focus overlay. Keyboard events are handled on `window`, with `preventDefault` for arrows, space, PageUp and PageDown.
  - Pointer lock, fullscreen and gamepad are optional and feature-detected; their UI hides when they are unavailable.
  - `AudioContext` resumes on the first gesture.
- **Context loss:**
  - `webglcontextlost` pauses the sim and shows a toast.
  - `webglcontextrestored` calls `engine.gpuReset()`: every system's `onGpuReset()` runs, pools are reallocated, cached packs are re-decoded and programs recompiled.
  - This path is tested with `WEBGL_lose_context`.
- **Degradation ladder:**
  1. dynamic resolution from 1.0 down to 0.6;
  2. preset step-down, with a toast;
  3. **safe mode**.

  Safe mode is entered with `?safe=1`, or automatically after two GPU failures. It renders directly to the canvas with three's tonemapping, no post, a 2D cloud layer, no shadows and minimum pools.
- **Pixel ratio** is capped at 1.0 × the render scale by default.
- **Partial publishes:** every pack is optional at runtime (§6.6).

### 6.12 Errors, logging, self-test
- `engine.log(level, system, msg, data)` writes to a ring buffer of 2,000 entries. `?debug=1` mirrors it to the console.
- QA fails on any `engine.errors` entry and on any console error.
- **`?selftest=1`**, also available under Settings → About, reports:
  - caps and probes;
  - whether wasm is allowed, and which FDM build was loaded;
  - `DecompressionStream`, WebP, `OffscreenCanvas` in workers, blob workers;
  - pointer lock and fullscreen;
  - a CRC check of a sample from every pack kind;
  - timings.

  It answers the open questions about the real host on the first real view.

---

## 7. Rendering contract (R owns `src/render`; every module complies)

### 7.1 API and features
- three.js **0.186.1** `WebGLRenderer` (WebGL2) with GLSL. No WebGPU in v3. Shader math lives in plain GLSL functions so it can be ported later.
- **Used when present:**
  - `EXT_clip_control`, for reversed-Z;
  - `EXT_color_buffer_float` and `EXT_float_blend`;
  - MRT;
  - `WEBGL_multi_draw` (BatchedMesh);
  - texture arrays and 3D textures;
  - anisotropic filtering, 8× on ground layers;
  - timer queries.
- **Without these features:**

  | Missing | Fallback |
  |---|---|
  | Float colour buffers | RGBA8 with RGBM encoding (low preset) |
  | `EXT_clip_control` | log depth |
  | Multi-draw | three's loop fallback |
- Height textures never rely on `OES_texture_float_linear`. They use `texelFetch` with manual bilinear filtering.

### 7.2 Frame graph (high preset)
Cadence is shown for user mode and for QA.

| # | Pass (owner) | Target | User cadence | QA |
|---|---|---|---|---|
| 1 | Transmittance 256×64 and multi-scatter 32² LUTs (R) | RGBA16F | on weather or haze change | once |
| 2 | Sky-view LUT 192×108 (R) | RGBA16F | every frame | once |
| 3 | Cloud shadow map 512², ±20 km (S) | R16F | every 4th frame | once |
| 4 | AP froxels 32×32×32, exponential slices to 120 km (R) | RGBA16F 3D | every frame | once |
| 5 | Sky and cloud panorama → cube 128 → PMREM + SH9 (R, S) | RGBA16F | every 30 frames, or when the sun moves > 0.5° | once |
| 6 | FFT ocean, 3×256² (W) | RGBA16F | every frame | once |
| 7 | CSM, 4 × 2048² DEPTH32F (R) | depth | cascades 0 and 1 every frame, 2 every 2nd, 3 every 4th | all, once |
| 8 | Planar reflection of the REFLECTION layer at ½ resolution (W) | RGBA16F | every frame (high and ultra) | once |
| 9 | Opaque main pass, MRT: colour RGBA16F + misc RGBA16F (velocity.xy, classId, specOcc) + reversed-Z D32F | full | every frame | once |
| 10 | Water surface, reading opaque depth (W) | HDR | every frame | once |
| 11 | GTAO at ½ resolution with bilateral upsample (R) | R8 | every frame | once |
| 12 | Compose: sky + AP by depth + AO (R) | HDR | every frame | once |
| 13 | Clouds and fog raymarch at ½ resolution (S): colour and transmittance + front depth | RGBA16F + R16F | ¼ of pixels per frame (2×2 Bayer), reprojected | all pixels, one frame |
| 14 | Cloud upsample and composite, depth-aware (S) | HDR | every frame | once |
| 15 | Transparent: sprites, thin lines, glass, particles, wakes, with AP inline and cloud transmittance (R, B, L, A, M, X) | HDR | every frame | once |
| 16 | Anti-aliasing: TAA (user) or SMAA 1x (QA) (R) | HDR | every frame | SMAA |
| 17 | Bloom: 6-mip dual filter (R) | RGBA16F | every frame | once |
| 18 | Exposure: centre-weighted log-average 64² → 1 (R) | R32F | every frame, adapted | metered within the same frame |
| 19 | ACES (Hill fit) + 32³ grading LUT + EASU/RCAS + blue-noise dither → canvas (R) | sRGB8 | every frame | once |

Modules add passes with `engine.render.pipeline.addPass({name, stage, order, render(ctx)})`.
- **Stages:** `prepass opaque afterOpaque volumetrics transparent beforeTonemap`.
- **`ctx`:** `{renderer, camera, colorRT, depthTex, miscTex, width, height, frame, qa}`.

### 7.3 Layers and class IDs
- **Layers** (`engine.render.LAYER`):

  | Layer | Name | Meaning |
  |---|---|---|
  | 0 | MAIN | Normal scene objects |
  | 1 | REFLECTION | Proxies drawn only into the planar reflection |
  | 2 | SHADOW_ONLY | Caster LOD proxies |
  | 3 | COCKPIT | The cockpit |
  | 4 | QA_DEBUG | Never drawn in shots |
- **Class IDs** (`engine.render.CLASS`) are written to `misc.b` and to the QA `ids` image:

  | ID | Class | ID | Class |
  |---|---|---|---|
  | 0 | sky | 8 | aircraft exterior |
  | 1 | terrain | 9 | cockpit |
  | 2 | water | 10 | traffic |
  | 3 | building | 11 | cloud (cloud alpha > 0.5) |
  | 4 | vegetation | 12 | sprite or light (sprite alpha > 0.5) |
  | 5 | landmark | 13 | fog deck |
  | 6 | pavement | 14 | thin line |
  | 7 | airport object | 15 | reserved |

### 7.4 Material contract and GLSL API
- **Two ways to make a world material:**
  1. `MeshStandardMaterial` or `MeshPhysicalMaterial` passed through
     `engine.render.patchMaterial(mat, {classId, shadows:'csm'|'none', cloudShadow:true, curvature:true, ap:'post'|'inline', velocity:'camera'|'object', emissiveUnits:'cdm2'})`.
     This uses `onBeforeCompile` with a stable `customProgramCacheKey`.
  2. A `ShaderMaterial` that includes `engine.render.glsl.common`.
- **`glsl.common` provides:**
  - `sf_curvature(inout vec3 p)`
  - `sf_linearDepth(float d)`, which handles both reversed-Z and log depth
  - `sf_sunVisibility(vec3 p, vec3 n)`, which multiplies CSM × cloud shadow × terrain shadow
  - `sf_sunRadiance()`
  - `sf_skyIrradianceSH(vec3 n)`
  - `sf_specularIBL(vec3 r, float rough)`
  - `sf_applyAP(vec3 c, vec3 p)`
  - `sf_writeGBuffer(...)`
  - `sf_noise*`
- **Shadow variants:** every custom vertex shader must give its shadow caster variant through `engine.render.makeDepthMaterial(mat)`, which reuses the same vertex chunks (displacement, curvature, instancing).
- **Fog and haze:** no module applies its own. AP is applied once by depth (pass 12). Transparent objects call `sf_applyAP` themselves.
- **Lights:** no three.js lights are allowed except:
  - ≤ 2 `SpotLight`s for the player's landing and taxi lights (M);
  - 1 cockpit flood light (M).

  Every other light is a SpriteLight or emissive (§7.10).
- **Textures:**
  - colour textures are sRGB (`SRGB8_ALPHA8`);
  - data textures are linear;
  - anything that can be minified has mipmaps.
- **No per-frame allocations** in hot paths. **No `Math.random` in `src/`**; use `engine.rng`, which is seeded. Both are grep-gated.
- **Velocity:** motion vectors come from camera motion by default. Moving objects (aircraft, traffic, animated lights) use their previous model matrix (`velocity:'object'`).

### 7.5 Depth, precision, curvature
- **Primary:** `new WebGLRenderer({reversedDepthBuffer: true})` when `EXT_clip_control` exists. Render targets use `DepthTexture` with `FloatType` (`DEPTH_COMPONENT32F`). The far plane is infinite. Near is 0.05 m in the cockpit and 0.5 m outside.
- **Fallback:** `logarithmicDepthBuffer: true`. It has its own smoke test (`?depth=log`).
- §4.3 and §4.7 apply to every pass, including shadow and reflection passes.
- Decals and markings use polygon offset in the reversed-Z sense, plus the layering rules of the airport module (§8.8). There must be no z-fighting at 30 km.

### 7.6 Photometry and exposure
- **Sun:** illuminance comes from the transmittance LUT, about 100–110 klux at noon. The sun disc luminance is clamped at 6e4 after pre-exposure.
- **Sky:** luminance in cd/m² from the LUTs.
- **Every shader outputs `L × uPreExposure`.**
  - In user mode, pre-exposure is the previous frame's exposure.
  - In QA it is an analytic EV estimate. This keeps values in half-float range.
- **Exposure:** `1 / (1.2 · 2^EV100)`, with EV100 clamped to [−3, 17].
  - User mode adapts with τ = 0.8 s when brightening and 1.6 s when darkening, so a cockpit/outside transition takes 0.5–3 s (A5).
  - **QA meters the same frame** with the same centre-weighted log-average. This is the steady state of the user path.
- **Reference values:**

  | Source | Value |
  |---|---|
  | Street lamp | 2,000 cd |
  | FAA L-864 obstruction light | 2,000 cd |
  | Bay Lights LED | 8–30 cd |
  | Windows | 8–45 cd/m² |
  | Storefronts | ~60 cd/m² |
  | Night unlit surfaces | lit only by moon and skyglow (~0.05 lux) |

  The clear colour is pre-exposed.

### 7.7 Shadows
- **CSM on high and QA:** 4 cascades of 2048² `DEPTH32F`.
  - Splits are a practical blend (λ = 0.75) from 0.05 m (cockpit) or 0.5 m to **8 km**. The reference split is 40 m / 250 m / 1.5 km / 8 km.
  - Shadow maps are texel-snapped.
  - Sampling uses 12-tap Poisson PCF, a 10% blend band between cascades and normal-offset bias.
- **Casters:**
  - Casters are culled **per cascade, per chunk of ≤ 256 m**. The city and trees use BatchedMesh sub-chunks or per-cell instancing; there are no monolithic instanced meshes.
  - Casters beyond cascade 1 use LOD proxies on `LAYER.SHADOW_ONLY`.
  - Per-object cascade masks go in `userData.shadowCascades`.
- **Sun visibility** = CSM × cloud shadow (S) × terrain shadow (optional upgrade, §14.1).
- **Gates (R1):**
  - shadow direction within 3° of the sun azimuth (C4);
  - no acne at 3 sun elevations;
  - caster culling cuts shadow triangles by ≥ 50% against no culling on the downtown fixture.

### 7.8 Atmosphere, sky, stars
- **Model:** Hillaire 2020 with ground radius 6,371 km.
  - Haze: Mie density from visibility, `β_M = 3.912/vis − β_R`.
  - A marine-haze profile is tied to the fog state.
  - AP froxels are 32×32×32 and also feed clouds (at the transmittance-weighted depth), water and transparents.
- **Sun:** disc of 0.53° with limb darkening and bloom, and **no spike rays** (A4).
- **Moon:** phase-correct.
- **Stars:**
  - The shipped catalogue holds stars to magnitude 6.0 (Yale BSC, public domain).
  - At runtime the limiting magnitude is computed from sky luminance (skyglow plus moon) and extinction. It is clamped so that **fewer than 300 stars are visible over SF** (A6).
  - The visible count is reported to QA.
- **Urban skyglow:** a horizon term weighted by a Bay-wide light-density map (from C's lights pack). Toward downtown the horizon L* is 6–20 and the zenith is 1–8 (A6).

### 7.9 Post and anti-aliasing
- **GTAO:** 2 directions × 6 steps at ½ resolution.
- **Bloom:** mip-chain sum, mixed before exposure at 4–10% with no threshold. The mix is tuned with the G1 halo metric.
- **TAA (user):** Halton(2,3) × 8, YCoCg variance clip, MRT velocity, history rejection by class and depth, RCAS 0.2.
- **QA:** SMAA 1x with zero jitter.
- **Dynamic resolution:** 0.6–1.0, driven by timer queries, with FSR1 EASU and RCAS.
- **Toksvig roughness** from normal-map variance on every normal-mapped material, to stop specular sparkle.

### 7.10 SpriteLights and ThinLines (R utilities used by B, L, A, M, X, W)
**SpriteLights:**
```js
const g = engine.render.sprites.createGroup({name, classId: 12, maxCount /* ≤ 65536 */, layer, origin /* float64 {x,y,z} */});
g.setLight(i, packed16 /* Float32Array(16): x,y,z (origin-local), cd, r,g,b (linear chroma, max=1), sizeM,
                          dirX,dirY,dirZ, cosOuter (−1 = omni), flashPeriodS, flashPhase, flashDuty, flags */);
g.setCount(n); g.markDirty(from, to); g.visible = bool;   // one draw per group; groups are per tile/cell for culling
```
- Lights are drawn as instanced quads, not `GL_POINTS`.
- Drawn size = max(1.5 px, the projected physical size), capped at 24 px. Radiance = I / drawn area, so the energy is conserved.
- Depth is tested against the opaque depth with a soft test. AP transmittance and the cloud and fog transmittance behind the cloud front depth are both applied.
- Directional lobes (PAPI, approach lights, aircraft lights) and flash patterns (strobe double flash, REIL, beacons) are evaluated in the vertex shader from `uTime`.
- G1: beyond 1 km, the core radius is ≤ 1.5 px and the halo ≤ 6 px.
- W draws vertically stretched reflections of selected groups (`flags` bit 0 = reflects; G7).

**ThinLines:**
```js
const ln = engine.render.lines.createGroup({name, classId: 14, colorLinear, roughness, metal, widthM, maxSegments, origin});
ln.setSegments(Float32Array [x0,y0,z0, x1,y1,z1, …]);
```
- Lines are camera-facing ribbons at least 1.25 px wide, with opacity = true width / drawn width, lit by the sun and sky and shadowed.
- They are used for cables, suspenders, masts and antennas. This prevents aliasing crawl (S2a: temporal pop ≤ 3).

### 7.11 Anti-pop rules (H1)
| Transition | Rule |
|---|---|
| Terrain | CDLOD geomorph over the last 30% of each range, and a 0.4 s cross-fade of heights when heights refine |
| VT pages | Fade in over 0.35 s; the coarser ancestor is shown until then |
| Buildings, trees, landmarks | Dithered cross-fades of ≥ 0.4 s with 10% distance hysteresis |
| Lights | Fade in over 0.5 s |
| Weather | Transitions take ≥ 30 s in user mode (instant in QA) |
| Streaming | Prefetch 30 s ahead along the velocity vector |

Nothing may disappear before its replacement is resident.

### 7.12 Programs and precompile
- Every module registers its materials and depth variants at `create()` with `engine.render.registerProgram(mat, tag)`.
- `precompile()` draws a hidden zoo scene with `compileAsync` and `KHR_parallel_shader_compile` behind the loading screen.
- **Hard cap: ≤ 60 programs at high (gate). Target ≤ 48.**
- A new material variant needs Q's approval in review.

### 7.13 Quality presets
**QA = high, except for temporal effects.** QA swaps TAA for SMAA and uses no jitter. Clouds keep the same ½ resolution but update every pixel. Exposure is metered in the same frame. All shadow cascades render every frame. Dynamic resolution is fixed at 1.0. Everything else is identical, so QA tests what users get.

| Knob | low | medium | high (default on a discrete GPU) | ultra | qa |
|---|---|---|---|---|---|
| Target | iGPU or phone, 30 fps | GTX 1050 / Iris Xe, 1080p | GTX 1660S / RTX 3060, 1080p 60 fps | RTX 3070+, 1440p 60 fps | = high |
| Render scale (dynamic) | 0.6–0.8 | 0.7–1.0 | 0.8–1.0 | 1.0 | 1.0 fixed |
| AA | FXAA | SMAA | TAA | TAA | SMAA, no jitter |
| CSM | 2 × 1024, 1 km | 3 × 2048, 3 km | 4 × 2048, 8 km | 4 × 4096, 10 km | 4 × 2048, 8 km, all cascades each frame |
| Terrain error / node grid | 4 px / 16² | 2 px / 32² | 1 px / 32² | 0.75 px / 64² | 1 px / 32² |
| VT layers (albedo / surface) | 96 / 64 | 192 / 96 | 320 / 128 | 512 / 192 | 320 / 128 |
| Clouds | ¼ res, ¼ update, 64 steps | ½ res, ¼ update, 128 | ½ res, ¼ update, 192 | ½ res, full update, 256 | ½ res, full update, 192, one frame |
| Water | 2 × 64², env | 2 × 128², probe | 3 × 256², planar ½ | 3 × 256², planar ½+ | = high |
| City LOD0 / LOD1 / HLOD radius | 1 / 4 / 10 km | 1.5 / 6 / 15 | 2.5 / 8 / 25 | 3.5 / 12 / 30 | = high |
| Trees: 3D / impostors to | 0 / 2 km | 0.3 / 3 | 0.6 / 4 | 1 / 6 | = high |
| AO | off | off | GTAO ½ | GTAO full | GTAO ½ |
| AP | 32³ | 32³ | 32³ | 32²×64, shadowed (upgrade) | = high |
| Lights density / traffic | 0.5 / off | 0.8 / low | 1.0 / on | 1.0 / on | 1.0 / on, frozen |
| Budget: triangles incl. shadows and reflection / draws | 1.0 M / 250 | 2.0 M / 400 | **4.0 M / 700** | 8 M / 1,200 | = high |

---

## 8. Module specifications
Each subsection is binding where it touches other modules. Implementation details beyond these lines belong to the owner, documented in `docs/agents/<ID>.md`.

### 8.1 Terrain: heights (G) and renderer (T)
**Height sources (G; research/elevation):**

| Area | Source | Notes |
|---|---|---|
| Core, ±65 km | NOAA CUDEM 1/9″ topobathy, newest vintage first (2025v1 > 2023 > 2022) | Holes are filled from BlueTopo 4 m, then from the far mosaic. |
| Horizon, to ±327 km | USGS 3DEP 1″ on land; AWS terrarium z8 offshore | |
| 2 m windows | CUDEM or USGS 1 m | |
| Rejected | Copernicus GLO-30 | It reads SFO runways 1.8–2.1 m low. |

**Levels (G):**

| Level | Spacing | Coverage |
|---|---|---|
| L0–L5 | 2048–64 m | far, to ±262 km |
| L6 | 32 m | core |
| L7 | 16 m | core |
| L8 | 8 m | land within ±25 km, plus shore and bathymetry near SF |
| L9 | 4 m | SF land, Marin Headlands, SFO, OAK |
| L10 | 2 m | SFO and OAK airport windows; Twin Peaks and Presidio only if the budget allows |

**Runway flattening (G), baked into L8–L10:**
- Pavement polygons come from apt.dat in TM.
- Runways (including shoulders) follow the **300 m running-mean centreline profile** of USGS 1 m, with no crown.
- Each taxiway or apron polygon gets **one fitted plane**.
- The flattened area blends into the surrounding terrain over 30–60 m.
- G writes the exact planes to `/home/user/work/v3/build/airport/<icao>_surfaces.json` for A. A's pavement mesh and physics surfaces use the same planes, so the difference is 0 cm by construction.

**Encoding (G; codec `med16`, §9.3):**
- Quantum: 0.25 m at L6–L7, 0.1 m at L8, 0.05 m at L9, 0.02 m at L10. Bathymetry below −2 m uses a 0.5 m quantum.
- A child tile is emitted only when the upsampled parent error is above EPS (0.5 m at L4, falling to 0.1 m at L10).
- Each tile stores `err`, the maximum deviation of the parent's upsample from this tile, in cm. T uses it for screen-space error.

**Packs and budget:**
- Packs are grouped by level band and spatial ancestor, 1–8 MB each.
- `data/terrain/base.png` holds L0–L5 plus L6 core (preload). The SFO window is also preloaded.
- Limits: **≤ 46 MB, ≤ 28 files, preload ≤ 15 MB**. Decode ≤ 2 s on 3 workers.

**Renderer (T):**
- **CDLOD:** one instanced draw of a 33² vertex grid (32² cells; 16² on low). Each node instance carries:
  - its rect;
  - a height-pool layer and sub-rect (the finest resident ancestor, scaled and offset);
  - a morph range;
  - a fade value.
- **Selection** uses geometric screen-space error, `err × projection < τ`, with τ = 1 px on high. Imagery resolution does not drive subdivision; the VT handles it.
- Geomorph and skirts. **No cracks and no holes** (H2).
- **Height pool:** R32F `DataArrayTexture` of 257² layers (160 on high). Sampling uses `texelFetch` with manual bilinear filtering. Per-fragment normals come from the heights.
- **Horizon:** L0–L5 out to ±262 km, plus a sea-level ring to 600 km. The curvature drop applies.
- **Draws:** ≤ 4 main draws and ≤ 2 shadow draws.
- **Shadows:** terrain casts in cascades 2–3 through a coarse proxy (node level − 1).
- **Forced residency:** the finest heights within 3 km of the aircraft. `ground.heightAt` reads the same Float32 tile the renderer uses.
- **Detail materials (T):**
  - A texture array of 12 materials at 512²: albedo modulation (mean 1.0) plus normal and roughness.
  - The materials are asphalt, concrete, grass, dry grass, scrub, sand, rock, forest floor, gravel roof, mud flat, salt crust and wet sand.
  - Detail is applied as a mean-preserving high-pass, `albedo *= detail / blur(detail)`.
  - The material is chosen from the surface class by 4-tap bilinear class blending, and the effect fades out by 1.5 km.
  - Detail UVs are tile-local (§4.7).
  - Budget ≤ 3 MB.

### 8.2 Ground imagery and surface (V produces; T renders the VT)
**Sources (V; research/imagery):**

| Rank | Source | Max level | Processing |
|---|---|---|---|
| 1 | **NOAA ERI** 2026 `WC2601a_OB_N_RGB`, with gaps filled from 2023 `WC2301a` | L12 (0.5 m) across the strip; **L13 (0.25 m) only in the showcase polygons** (GG Park west, Ocean Beach / Lands End, Lake Merced; ≤ 9 km²; optional) | Mosaic; flight-line seam blend; low-frequency colour match to S2★ only in a 200 m ring at the strip border; LiDAR registration check. |
| 2 | **Satellogic EarthView, colour-matched (EV-cm), 1 m.** SN27 (2022-10-20, 21° off-nadir) and SN15 (2022-11-19, 4° off-nadir). | L11 | (a) Per-region gain to S2★ (σ = 25 m) and dark-object de-haze. (b) **Registration** to the LiDAR frame by phase correlation per 384 m region, as a smooth shift field; target residual ≤ 1.5 m (measured offsets are 2–16 m). (c) **Tower-lean exclusion:** within 1.5 × h of buildings > 30 m, on the lean side, the page uses the next source. (d) Validity masks. |
| 3 | **SYNTH**, class synthesis with no baked shadows, 1 m | L11 (L12 in the dense core as an upgrade) | Central SF where neither ERI nor EV exists. Classes come from registered Overture footprints and roads, LiDAR nDSM, multi-return, roughness and NDVI. Colour comes from ridge-regression unmixing of summer S2. Detail comes from ERI high-pass exemplars and pavement intensity (lane paint). Diffuse sky-visibility AO. |
| 4 | **S2★**: Sentinel-2 L2A summer median (May–Aug 2024–26), SCL masked, **no extra BOA offset** | L8 core, L6 far | Colour-transformed toward ERI with a 3×3 matrix plus monotone per-channel tone curves, fitted on the ERI overlap and validated on a hold-out. If the transform does not improve ΔE, it is skipped. |

**Composer** (per page P at level k):
1. Compute each source's coverage from its validity mask, after removing nodata, cloud and lean areas.
2. Emit P only if a source with > 2% coverage has a native GSD ≤ 1.25 × the texel size of level k. Otherwise the runtime uses the ancestor.
3. Composite in rank order with distance-transform feathered masks (48 m) and a 4-level Laplacian blend.
4. Replace water pixels (from G's water mask) with a neutral seabed albedo graded by depth. W draws the water surface.
5. Cap pages that are ≥ 98% water at L8.

**Pyramid:** built **bottom-up**. Each parent is the sRGB-correct 2×2 downsample of its children, and gutters are copied from the neighbours at the same level. This is the seam guarantee for B3.

**Encoding and packs:**
- WebP RGB, q78 (q70 for water-heavy pages), 272².
- Packs are grouped by spatial ancestor and level band, 1–12 MB each. `data/imagery/index.png` lists every page (§9.4).
- Limits: **≤ 84 MB and ≤ 45 files**. Targets: S2★ 10, EV 24, ERI 0.5 m 24, SYNTH 18, showcase ≤ 6 (included only if the total still fits). The map mosaic is ≤ 2 MB.

**Side outputs (V):**
- `/home/user/work/v3/build/imagery/coverage.tif`: source ID per 4 m, used by C and B.
- `data/imagery/map/`: a WebP pyramid for U's VFR map (64 m/px over ±65 km, 8 m/px over SF and SFO).

**Surface pages (V):**
- 136² RGBA8 linear, codec `deflate` (exact bytes; never an image codec), levels L0–L10.
- Channels:

  | Channel | Content |
  |---|---|
  | R | class ID |
  | G | water fraction (0–255) |
  | B | canopy fraction |
  | A | shoreline signed distance, ±64 m mapped to 0–255, with 128 at the shoreline |

- Classes:

  | ID | Class | ID | Class |
  |---|---|---|---|
  | 0 | water | 8 | sand / beach |
  | 1 | asphalt | 9 | rock |
  | 2 | concrete / sidewalk | 10 | bare soil |
  | 3 | roof | 11 | mud flat / marsh |
  | 4 | lawn | 12 | salt pond |
  | 5 | tree canopy | 13 | airport pavement |
  | 6 | dry grass | 14 | rail / gravel |
  | 7 | scrub | 15 | sports field |

- Built from WorldCover 10 m, Overture land use and water, G's masks and, inside SF, SYNTH classes.
- Limits: **≤ 6 MB and ≤ 6 files**.

**VT runtime (T):**
- **Two VTs** with the same code: `albedo` (272², SRGB8_ALPHA8, mips 0–4) and `surface` (136², RGBA8, mips 0–3).
- **Physical pools** are `sampler2DArray`s. Layer counts depend on the preset (§7.13).
- **Page tables:** for each level kMin…kMax, a 64×64 **toroidal window** centred on the camera. They are stored as an RGBA8UI 2D array:
  - RG: physical layer (16 bit);
  - B: ancestor delta (3 bits) and flags;
  - A: fade.

  A missing page points to its nearest resident ancestor with a delta, so there are **never holes**.
- **Shader:** `sf_groundAlbedo(xz, dPdx, dPdy)` and `sf_surface(xz)` (T's GLSL chunk in `engine.ground.glsl`). The page level comes from the footprint, and `textureGrad` samples inside the page. The 8 px gutter supports 8× anisotropy. While a page is fading in, it is blended with its ancestor (two samples).
- **Page selection** runs on the CPU and is deterministic, costing ≤ 1 ms per frame.
  - Inputs: the selected CDLOD nodes, with the projected texel footprint × 1.25.
  - Priority: screen area. Eviction: LRU. Levels ≤ 7 are pinned.
  - There is no GPU feedback pass, so QA is deterministic.
- **Decode:** in a worker, WebP is decoded with `createImageBitmap` and an OffscreenCanvas 2D context, then sRGB-correct mips are built and transferred. The main thread uploads with `texSubImage3D`, restoring three's state cache afterwards. Uploads are capped at ≤ 8 pages per frame on high and are unlimited during settle.
- **Consumers:** terrain (T), roofs (B), shoreline and seabed (W), the VFR map (U, which uses the mosaic instead).

**Gated upgrades (§14.1):** EV LiDAR de-shadowing, EV roof parallax offsets, freeway car removal (B4) and the paint SDF layer. Each is integrated only after its harness metric improves.

### 8.3 Water (W)
- **Waves:** Tessendorf + JONSWAP FFT by fragment ping-pong, 3 cascades of 256² (high).
  - Bay: fetch-limited spectrum with patches of 512 / 128 / 32 m.
  - Pacific: swell, with patches of 1024 / 256 / 64 m.
  - Wind comes from `env.wind`. Foam comes from the Jacobian, plus shoreline foam from the surface A channel. Surf bands at Ocean Beach.
- **Geometry:** a displaced concentric grid to 10 km around the camera, then a flat normal-mapped plane to the horizon. It sits at `WATER_Y` with the curvature drop. The pass runs after the opaque pass and reads opaque depth (seabed) to compute shallow transmittance: in 0–2 m of water the seabed shows through.
- **Lakes and ponds:** `data/water/water.json` (G) lists polygons with surface levels and types (lake, reservoir, pond, salt pond). They are drawn as calm flat polygons at their own level, with colour from imagery and type.
- **Optics:**
  - Fresnel with n = 1.33, reflecting the sky-view LUT plus the cloud panorama.
  - GGX sun glitter. Unresolved slope variance is added to the roughness (LEAN-style), giving a stable glitter path (F2).
  - Turbidity colour: the open Bay is green-grey-blue (F4); shallows near SFO are browner.
- **Reflections:**
  - **High:** planar reflection at ½ resolution of `LAYER.REFLECTION` only (terrain coarse LOD, landmark LOD2, skyline HLOD, sky; ≤ 0.2 M triangles, ≤ 50 draws), with ripple distortion. **No frame-edge cutoff** (F3).
  - **Medium:** a 128² cube probe refreshed every 2 s or 500 m.
  - **Night:** reflected SpriteLights, stretched vertically by slope variance (height/width ≥ 3, G7).
- **API:** `engine.water.heightAt(x, z)` (waves approximated), `isWater(x, z)`.
- **Textures:** budget ≤ 0.5 MB.

### 8.4 Sky volumes and weather (S)
**Cumulus (research/rendering §3):**
- The envelope is an offline recursive sphere-packed SDF: 600×100×600 voxels at 40 m (24 × 4 × 24 km), R8, wrapped and tiled, shipped through SFPK with the `deflate` codec.
- An optional second variant (towering cumulus or Sc breakup) is included only if the budget allows.
- Noise: Perlin–Worley 128³ RGBA and Worley-fBm 32³.
- **Weather map:** 512² over ±40 km. It holds coverage, type and base offset per region. Coverage is applied by shifting the SDF threshold. It is deterministic per seed.
- **March:**
  - Sphere tracing through empty space (`t += max(dt, −sd − 60)`). Inside cloud, the step is max(30 m, 0.4% of t). Blue-noise jitter.
  - Lighting: 6 light steps, 3 multi-scattering octaves (0.35 / 0.5 / 0.5), dual-lobe HG (0.8 / −0.3), a powder term and height-graded ambient. Sun radiance ≫ ambient.
  - Stronger multi-octave erosion breaks up visible sphere shapes.
- **Composite:** at the transmittance-weighted depth. AP is applied from the froxels. The march is limited by scene depth, so towers poke through.

**Other layers:**
- **Stratus / overcast:** a flat slab with noise-driven top and base, **not cumuliform** (E3).
- **Cirrus:** a fibrous 2D layer at 8–10 km.

**Karl the Fog:**
- **Offline flow map:** 512² over ±32 km, holding top height, thickness and density. The sea-fog thickness potential is limited by terrain, so fog fills valleys and spills over ridges lower than the top and through the Golden Gate gap.
- **Defaults:** top at 180 m MSL, std 5–30 m; base at sea level offshore and 60 m in the strait.
- **Rendering:** advected by the wind, with 30–100 m wispy edges from curl noise. It is marched in a fine slab within the same raymarch (5–20 m steps). Inside the fog σ = 3.912 / visibility (200–800 m).
- **Lighting:** soft sun shadows inside, and the western face lit warm by a low sun.

**Cloud shadows:** a top-down optical-depth map, 512² over ±20 km (1024² on ultra). It is published as `env.cloudShadow` and multiplied into `sf_sunVisibility`.

**Weather presets:** `clear few scattered broken overcast karl karl-high golden-haze`. Parameters are:
- `layers[{type, coverage, baseM, topM}]`;
- `visibilityM`, `fog {topM, baseM}`;
- `wind {fromDeg, speedMS, gustMS}`, `turbulence`.

Wind and turbulence feed JSBSim, with Dryden turbulence applied by P. Transitions take ≥ 30 s in user mode.

**Budget:** data ≤ 6 MB including stars (R). The QA cloud frame at ½ resolution takes ≤ 4.5 s.

### 8.5 City data (C)
**Inputs:**
- Overture `2026-09-23.1` (buildings, building_part, transportation segments, infrastructure, land_use, land_cover, water), fetched by row-group range reads by G0.
- The **LiDAR raster store** (G0 job): `/home/user/work/v3/build/lidar/<tx>_<ty>.npz`, one per L9 tile. Each holds 0.5 m DSM and DTM (uint16 dm), class-normalised intensity, multi-return fraction and point count (u8). Sources at EPT depth 8:

  | Area | EPT dataset |
  |---|---|
  | SF | CA_SanFrancisco_1_B23 |
  | SFO and San Bruno | CA_CaliforniaGaps_3_B23 |
  | Oakland, Alameda, Emeryville | AlamedaCo_{1,2,3}_2021 |
  | Marin Headlands and Sausalito | NoCal_Wildfires_B5b_QL1_2018 |

**Per-L9-tile products:**
1. **Footprint registration** to the LiDAR frame: phase correlation of the footprint mask against nDSM > 3 m, applying a shift of ≤ 5 m.
2. **Level-split tiers:** 1 m histogram peaks with ≥ 25 m² support, nested masks, opening, simplification to 0.6 m and clipping to the footprint. Then **2 residual-refinement passes**.
3. **RANSAC roof planes** for low-rise buildings: ≤ 5 planes, 0.2 m tolerance, ≥ 5 m² each. Convex roofs use min-of-planes; non-convex roofs use facet polygons.
4. **Rooftop boxes** from the LiDAR residual (HVAC units, penthouses).
5. **Roof TINs** (max error 0.5 m) for ~40 curated landmark buildings, unless L models that building itself.
6. **Trees:**
   - Canopy height model (CHM) > 3 m, outside footprints dilated by 1.5 m, with multi-return fraction > 8%.
   - Tops are 4.5 m maxima; crowns come from watershed.
   - Reject candidates within 5 m of a taller building and cap heights at the local p95.
   - Species: palm, broadleaf, cypress/pine, eucalyptus.
7. **Roof albedo**, 1 m, only for roofs flagged `own`: EV lean zones and areas without imagery. It comes from intensity tinted by S2 unmixing.
8. **Roads** (class, width, lit flag, bridge or tunnel layer) and signals.
9. **Lamps:**
   - Staggered ~45 m apart on major roads, one side every ~60 m on residential roads, none on service roads or unlit park roads.
   - Plus Overture's mapped street lamps. About 50k in SF.
10. **FAA beacons** on tiers ≥ 61 m.
11. **Building base height** sampled from G's **final flattened heightfield**, via `tools/pipelines/common/heights.py`.

**Coverage:**
- **SF:** all 166,709 buildings at full detail.
- **Periphery** (Oakland downtown, Alameda, Emeryville, Sausalito/Tiburon, Peninsula near SFO, within 30 km): footprints simplified to ≤ 12 vertices plus one height, in low-priority packs.
- **Bay-wide night light points** (~250k) and a light-density map for skyglow.

**Outputs:**
- `data/city/index.json`;
- SFC1 tile packs grouped per L7 block, ≤ 10 MB each;
- `data/city/lights.png`;
- `data/city/roads.png`, used by X and by the street-graph checks.

**Budget:** **≤ 25 MB and ≤ 14 files** (SF ≤ 18, periphery ≤ 5, lights and roads ≤ 2). Decode takes ≤ 0.15 s per dense km² in a worker.

### 8.6 City renderer (B)
**Tile build** (worker job `city.buildTile`):
- Uses earcut for walls, roof planes (clipped by the plane arrangement), boxes and TINs.
- Honours `world.addExclusion`.
- **Foundation skirt:** walls extend below the base by max(2 m, local terrain range + 3 m), so buildings never float over coarse terrain LODs.
- Vertex attributes: tile-local position, oct-encoded normal, `wallU` (metres along the wall), `wallV` (height in metres), style, flags, and a building seed.

**Draws:**
- One `BatchedMesh` per tile per LOD, with 16 sub-chunks (256 m) for culling in the main and shadow passes.
- One uber-material handles walls and roofs, branching on a flag.
- About 2 draws per tile, and **≤ 150 city draws including shadows**.

**LODs:**
- **LOD0** ≤ 2.5 km: everything.
- **LOD1** to 8 km: tier prisms only, merged 2×2 tiles.
- **HLOD** to 25 km: buildings ≥ 12 m merged per L7 block with simplified rings, for skyline silhouettes (H3).
- Dithered cross-fades of 0.4 s.
- Shadows: LOD1 proxies in cascades 0–1, HLOD in cascades 2–3.

**Facades:**
- A mipmapped `DataArrayTexture`: 24 styles × 512², holding albedo + window mask, and normal + roughness + lit mask.
- World-space bays of 3–4.5 m and floors of 3.2–4.2 m. Mip filtering removes window aliasing.
- Style is chosen from class, height, footprint shape and neighbourhood palette (Victorian pastels, Sunset stucco, SoMa brick, downtown glass).
- **Glass curtain wall above 40 m:** F0 0.04–0.08, roughness 0.05–0.25, reflecting the PMREM.
- Ground-floor storefront band. Party walls have no windows.
- Requirement: ≥ 3 facade materials per block (C2).

**Roofs:**
- Where `roofSource ≠ own`, roofs sample `sf_groundAlbedo(xz + parallax)`. Parallax is 0 unless the upgrade is active.
- Roofs flagged `own` use C's roof albedo.
- Plane normals; gravel or membrane detail; rooftop boxes.

**Trees:**
- Six procedural species.
- Meshes: 400 triangles for LOD0 (≤ 300 m) and 120 triangles for LOD1 (to 600 m).
- **Octahedral impostors baked offline** in a headless sandbox page (8×8 views, 128 px, 6 species), shipped in `data/textures/trees*`, used to 4 km.
- Instancing per 256 m cell, with wind sway.
- Procedural fill from canopy fraction where LiDAR trees are absent (Marin, East Bay hills).

**Night:**
- **Windows:** lit in coherent blocks of 7 per floor. The lit fraction depends on the hour, 15–35% (G3 allows 15–50%). Colour temperature 2,700–5,000 K, luminance 8–45 cd/m², storefronts 60 cd/m².
- **Lamps:** SpriteLights at 2,000 cd. LED 3,000–4,000 K; sodium on freeways and some arterials.
- **Night lightmap:** B fills R's `uNightLightTex` clipmap (RGBA16F 2048² at 4 m over ±4 km, plus a 1024² level at 16 m). It is splatted in a worker from lamps (1.0 = 50 lux), and sampled through `sf_nightLight(xz)` by terrain, airport and pavement.
- **Beacons:** FAA red L-864 SpriteLights on tiers ≥ 61 m.
- **Far field:** Bay-wide light points as subsampled, intensity-conserving sprites, never blobs.

**Colliders:** `world.addColliderProvider` (point-in-tier tests near the aircraft) and an optional roof surface provider.

**Budget:**
- Buildings: ≤ 0.95 M main + 0.4 M shadow triangles. Trees: ≤ 0.3 M + 0.1 M.
- Textures: facades ≤ 2 MB, trees ≤ 1.5 MB.
- ≤ 2 tile uploads per frame. Tile build ≤ 150 ms in a worker.

### 8.7 Landmarks (L)
**Pipeline:**
- Parametric Node generators (`tools/pipelines/landmarks/*.mjs`, using three.js geometry) produce GLB with `KHR_mesh_quantization`.
- Each landmark ships LOD0, LOD1 and LOD2 (LOD2 also goes on the REFLECTION layer), plus `landmarks.json` with lights, decks, colliders and exclusions. Everything is packed in SFPK.
- At runtime, `GLTFLoader.parse` loads the bytes. No URL is ever handed to a loader.

**Golden Gate Bridge:**
- Towers 227 m above water; deck 67 m; main span 1,280 m; side spans 343 m.
- International Orange #C0362C, weathered PBR.
- Portal struts and bracing, truss, main cables, suspenders every 15.2 m (ThinLines at distance).
- Lights: tower floodlights, aviation beacons on the tower tops, sodium roadway lights.
- LOD0 ≤ 150k triangles.

**Bay Bridge:**
- West span: two suspension spans and the central anchorage. **Bay Lights:** about 25k LEDs on about 300 vertical cables, animated, visible from both sides ("Bay Lights 360"). Each LED is a discrete SpriteLight, giving ≥ 300 distinct blobs from 2 km (G4).
- East span: the SAS tower.

**Towers and buildings:**
- Salesforce Tower 326 m, with an animated LED crown.
- Transamerica Pyramid 260 m, with a lit spire and a red tip.
- Coit Tower, floodlit.
- Sutro Tower, a 298 m three-legged mast with beacons.
- Ferry Building, clock tower lit.
- City Hall dome, lit.
- Palace of Fine Arts.
- Alcatraz cellhouse and lighthouse.
- Oracle Park, with light towers.

**Template bridges:** San Mateo, Richmond–San Rafael and Dumbarton, built from road geometry.

**Registrations:**
- Exclusions for generic buildings and trees under landmarks.
- Deck surfaces (`kind:'deck'`) for physics.
- Colliders.
- REFLECTION proxies.

**Budget:** ≤ 4 MB and ≤ 3 files. ≤ 0.25 M main + 0.1 M shadow triangles in view, ≤ 60 draws.

### 8.8 Airports (A)
**Verified KSFO facts** (parsed from `/home/user/fg/fgdata/Airports/apt.dat.gz` on 2026-10-04; X-Plane Gateway via FlightGear, GPL):
- **Runways:** 4 runways, all 60.96 m (200 ft) wide asphalt with centreline lights and edge lights (code 2). Every end has precision markings (code 3) and REIL (code 1).

  | Runway | Displaced threshold | ALS (apt.dat code) | TDZ lights |
  |---|---|---|---|
  | 01R | 149.96 m (end at 37.60620279, −122.38114713) | none | no |
  | 01L | 149.96 m | none | no |
  | 28R | – | ALSF-II (2) | yes |
  | 28L | – | SALS (7) | no |
  | 19L | – | SSALF (6) | yes |
  | 10L, 10R, 19R | – | none | no |
- **Visual glide-slope indicators (6 row-21 objects):**
  - PAPI-4L objects labelled 10L, 19L, 28L and 28R, plus one labelled "19R". The "19R" unit sits at the south end facing 027.7°, so it serves 01L. **Use the position and orientation, not the label.**
  - One VASI labelled 10R.
- **Features:**
  - 75 pavement polygons (row 110).
  - 166 linear features (row 120). There are 2,145 nodes across the pavement and linear-feature records (rows 111–116).
  - 32 signs (row 20).
  - 10 startup locations (row 15): GA 1 and gates A2, B24, C41, C44, E62, E63, F81, G94, G95.
  - Tower viewpoint (row 14), 1 beacon (row 18), 8 windsocks (row 19).
- **No** row 1300/1301 gates, **no** row 1200/1201 taxi network, **no** row 1050 frequencies; only the old rows 50–56.
- **KOAK:** 4 runways, 8 helipads, 92 pavements, 653 linear features, 175 signs, 68 startup locations, 16 light objects (PAPIs and wig-wags).

**Pipeline** (`tools/pipelines/airportgen`, reading G's parsed JSON and surface planes):
- Bezier pavement polygons are triangulated offline and draped on the planes.
- Procedural PBR asphalt and concrete with TDZ rubber deposits, patching, cracks and grooving, blended into imagery at distance.
- **Markings** follow FAA AC 150/5340-1M, generated from runway codes and width. For a 200 ft runway that means:
  - 16 threshold bars;
  - designators ("1R");
  - an aiming point ~1,000 ft past the threshold;
  - TDZ marks;
  - centreline (120 ft stripes, 80 ft gaps) and edge lines;
  - displaced-threshold arrows and arrowheads;
  - hold-short lines.

  apt.dat line codes become SDF ribbons. Glyphs come from SDF atlases. Markings must be crisp at any altitude.

**Lights** (SpriteLights with directional lobes):

| Light | Specification |
|---|---|
| Runway edge | ≤ 60 m spacing; white, with the last 600 m yellow |
| Centreline | 15 m spacing; alternating red/white over the last 900 m, red over the last 300 m |
| TDZ bars | Where flagged |
| ALS | Per code, on the Bay piers |
| REIL | Synchronised strobes at 2 Hz |
| PAPI | 4 units with angle bands at 2.5 / 2.83 / 3.17 / 3.5°; **visible from ≥ 5 km** (G6) |
| Taxiway | Blue edge, green centreline, from line-light codes |
| Other | Stop bars; a rotating white/green beacon |

**Signs and structures:**
- 32 signs as an emissive text atlas built at load, in FAA colours.
- Windsocks animated by `env.wind`.
- The 2016 ATCT (parametric, 67 m).
- Jet bridges.
- **Parked AI airliners** at the row-15 gates plus Overture aeroway gates (M's AI models, instanced, ≤ 30).

**Physics:** every runway, taxiway and apron polygon is registered with `world.addSurface` using G's planes. The physics surface and the rendered pavement agree to ≤ 5 cm.

**Other airports:**
- **KOAK:** runways, markings and lights; signs and stands if the budget allows.
- **KSQL, KHAF, KPAO:** runways only.

**Budget:** ≤ 4 MB and ≤ 3 files. ≤ 0.15 M + 0.05 M triangles, ≤ 40 draws, lights in ≤ 4 sprite groups.

### 8.9 Physics (P)
**Builds** (re-authored scripts in `tools/fdm/`; emsdk **6.0.10** pinned; JSBSim at `/home/user/tools/jsbsim`, commit 27ec217):
- **wasm:** `-O3 -fwasm-exceptions`, 1.65 MB, shipped as `data/fdm/jsbsim.wasm.png` (SFPK).
- **JS fallback, "hybrid B":**
  - `-fexceptions` everywhere except `FGXMLElement.cpp`, `FGPiston.cpp` and `FGOutputTextFile.cpp`, which use `-fignore-exceptions`.
  - `-Os -sWASM=0 -sDYNAMIC_EXECUTION=0`, giving 3.88 MB. Shipped as `data/fdm/jsbsim-js.js`.
  - **Gate:** AST depth < 400, measured with acorn.
  - If `-sWASM=0` is removed, Binaryen's standalone `wasm2js` is the fallback.

**C ABI** (written from scratch, `tools/fdm/bind/jsbsim_bind.cpp`):
- `jsb_create`, `jsb_load(id, root, model)`, `jsb_set_dt`, `jsb_handle(id, path, create)`, `jsb_get`, `jsb_set`, `jsb_get_many`, `jsb_run(id, n)`.
- `jsb_ic(id, lat, lon, altM, hdgTrue, kts, onGround)`, `jsb_trim(id, mode)`, `jsb_state(id, out*)` (64 doubles), `jsb_gear(id, out*, max)`, `jsb_destroy`, `jsb_error`.
- **Ground callback:** `EM_JS js_ground(inst, lat, lon, altM, out*)` writes `[h, nx, ny, nz, muStatic, muRolling, bump, solid, x, z]`. It is answered synchronously from `world.getGround` and keeps an 8-entry per-sim-time cache.

**Runtime:**
- Probe for wasm (§6.11), then load the aircraft XML bundle (`data/fdm/aircraft.png`) into MEMFS.
- Fixed 120 Hz on the main thread, with steps batched per frame through `jsb_run`. Measured cost: 31–87 µs per step in wasm, ≤ 346 µs in JS. `?fdm=js|wasm` forces a build.

**Aircraft:**
- **C172P** (default; LGPL; tuned to the POH).
- **A320:** the FlightGear FDE reduced to normal-law FBW, FADEC and spoilers. It needs a dedicated tuning pass (P2). If tuning fails, JSBSim's own LGPL A320 is used.
- **F-16** (optional, cut line 1).

**Environment:** wind, gusts and Dryden turbulence from `env`.

**Assists** (on by default, per-aircraft config):
- auto-rudder and yaw damper;
- auto-trim;
- differential-brake steering;
- rate/expo keyboard stick;
- pitch authority versus speed;
- autopilot (HDG, ALT, VS);
- an ILS approach cue with auto-flare for SFO 28L/28R/19L, synthesised from runway geometry;
- A320 alpha-prot and alpha-floor.

**Crash detection:** hard landing, wing/tail/nose/pod strike from M's contact points, gear-up landing, over-g, ditching above 12 kt, and building or landmark collider hits. Each triggers the `crash` event, then reset.

**Spawns** (`src/flight/spawns.js`, resolved from `data/world.json`):
- **Default: `KSFO-01R`.** C172P lined up 30 m past the 01R runway end on the centreline, heading 027.8° true, engine running, parking brake set. Local time 10:30 today. Weather `scattered`.
- Other runway spawns: `KSFO-01L`, `KSFO-28L`, `KSFO-28R`, `KSFO-19L`, `KSFO-10L`.
- Gates from the row-15 startup locations.
- Airborne:
  - `sfo-28r-final` (3 nm, 1,000 ft);
  - `goldengate` (1,500 ft);
  - `downtown` (1,500 ft);
  - `baybridge`;
  - `alcatraz`;
  - `halfmoonbay`;
  - `KOAK-30`.

### 8.10 Aircraft models and cockpits (M)
**Converter** (`tools/pipelines/models/fg2glb.py`):
- **Inputs:** AC3D files; FlightGear model XML (rotate, translate, spin, select, textranslate, material, range, light, including includes and offsets); and effects.
- **Outputs:**
  - GLB 2.0 with `KHR_mesh_quantization` and `EXT_texture_webp`. DDS and PNG textures are converted with Pillow.
  - `anim.json` (§9.7).
  - `meta.json`: eye point, light positions, LODs, **contact points checked against the JSBSim gear to ± 5 cm**, triangle counts, credits.
- PBR heuristics derive metalness and roughness from material names and textures, plus hand-tuned constants.
- **Per-vertex AO** is baked with a numba BVH: 64 rays, 2 m range in the cockpit and 6 m outside.
- Exterior LODs at 50k and 10k triangles.

**Runtime** (`src/models`):
- `GLTFLoader.parse`; FG property emulation over `flight.props` and `state`; an animation evaluator.
- Lights:
  - nav, strobe (double flash about 1 Hz), beacon and logo lights as SpriteLights;
  - landing and taxi lights as ≤ 2 SpotLights plus a glare sprite (halo ≤ 8°).
- Prop-disc blur. A320 wing flex.

**Cockpits:**
- **C172P:** 3D steam gauges with needles driven by properties.
- **A320:** PFD, ND, E/WD, SD and ISIS drawn with Canvas2D or OffscreenCanvas into a `CanvasTexture` at 20 Hz; text ≥ 9 px at the standard shot (I2).
- **F-16:** HUD and MFD (optional).
- Night backlighting and a flood light.
- Windscreen reflection and dirt only when facing the sun, adding ≤ 8 L* (I3).
- Window-frame shadows from cascade 0 (I1).

**AI airliners:** low-poly A320 and 777 from `fgdata/AI/Aircraft` (≤ 10k triangles each, liveries as WebP), for A (parked) and X (moving).

**Budgets:**

| Model | Exterior triangles | Cockpit triangles | Download |
|---|---|---|---|
| C172P | ≤ 120k | ≤ 250k | ≤ 6 MB |
| A320 | ≤ 200k | ≤ 300k | ≤ 8 MB |
| F-16 | – | – | ≤ 3 MB |
| AI airliners | – | – | ≤ 1.5 MB |

In view, the aircraft takes ≤ 0.3 M triangles and ≤ 150 draws, including the cockpit.

### 8.11 UI, cameras, input, audio (U)
**Cameras** (`engine.cameraRig`):

| Mode | Behaviour |
|---|---|
| Cockpit | Eye point from `meta.json`; custom slots saved with Ctrl+Alt+0–9 and recalled with Alt+0–9; G-load head motion ≤ 2 cm per g-level (toggleable; J3) |
| External orbit | Critically damped spring inertia; mouse drag and wheel; never below 2 m AGL (J2) |
| Drone | Free 6DOF with adjustable speed |
| Showcase | Slow auto-orbit of a landmark or the aircraft |
| Tower | Nearest of KSFO or KOAK |
| QA | Exact pose |

J2: no frame-to-frame direction change > 2× the median during a steady orbit.

**Input:** keyboard (MSFS-like default bindings, listed in Help), mouse, the standard gamepad mapping, and touch sticks usable at 390×844.

**UI** (DOM; Inter woff2 with Turkish glyphs, OFL; CSSOM styling only):
- Dark translucent rounded panels: background alpha 0.6–0.85, backdrop blur, white sans-serif text.
- **Loading screen** with per-stage progress.
- **Start menu:** aircraft carousel, departure list and map, time presets and slider, weather presets, quality.
- **Top toolbar** that auto-hides after 2 s idle.
- **Panels:** weather, time, camera, VFR map (Canvas2D over V's map mosaic, plus coastline, airports and the aircraft symbol), settings, help, credits, About/selftest.
- A text-only external HUD (IAS, ALT, HDG °M, VS).
- **`V` hides all UI** and leaves zero UI pixels (K1).
- EN/TR, auto-selected from `navigator.language`.

**Audio** (WebAudio):
- FlightGear sound sets as MP3: engine loops crossfaded and pitched by RPM or N1; wind by IAS and beta.
- Ground roll, touchdown, gear and flaps, stall horn, A320 chimes and callouts, crash, foghorn in Karl.
- An interior filter.
- Starts after the first gesture.
- Budget ≤ 4 MB.

### 8.12 Traffic (X)
- **Cars (MUST, minimal):**
  - On C's road graph: motorways, trunks, primaries and bridge decks (Bay Bridge, GGB, San Mateo), plus major SF streets.
  - Density follows the time of day. Seeded.
  - Instanced low-poly cars (≤ 300 triangles, 6 variants) within 3 km.
  - **Head- and tail-light SpriteLight streams** to 15 km: white toward the camera, red away (S3a).
- **AI airliners (MUST):**
  - Arrivals on 28L/28R from the SE over the Bay on a 3° path; departures from 01L/01R.
  - Kinematic splines, with lights. They avoid the player's runway.
- **Boats (SHOULD):** ferries, container ships and sailboats, with wakes.
- **Budget:** ≤ 1.5 MB and ≤ 3 files. ≤ 0.1 M + 0.03 M triangles, ≤ 20 draws, ≤ 0.5 ms CPU per frame.

---

## 9. Data formats

### 9.1 SFPK container (all binary data)
The decoder is `src/data/sfpk.js` (K): pure ESM that runs in Node, workers and the main thread. The writer and reader are `tools/pipelines/common/sfpk.py` (G).

**File layout.** An SFPK file is a valid PNG:
- PNG signature.
- `IHDR`: width **4096**, height = ceil(N / 4096), bit depth 8, colour type 0 (grey), interlace 0.
- One or more `IDAT` chunks forming one zlib stream. Every scanline is filter byte **0** followed by 4,096 bytes.
- `IEND`.

**Pixel byte stream:**
```
off 0   "SFPK"            4 B ASCII magic
off 4   u32le version     = 1
off 8   u32le headerLen   bytes of UTF-8 JSON
off 12  u32le payloadLen
off 16  u32le crc32       IEEE CRC-32 of the payload (zlib.crc32)
off 20  header JSON       {"v":1,"kind":K,"entries":[[key,off,len,codec,meta|null],...],"meta":{...}}
        zero padding to a 16-byte boundary
P       payload           entry offsets are relative to P; entries sorted by key; keys unique
        zero padding to the end of the last scanline
```
- **kind** is one of `terrain imagery surface index city airport landmark model fdm clouds sky tex audio traffic misc`.
- **codec** is one of:

  | Codec | Meaning |
  |---|---|
  | `raw` | bytes as stored |
  | `deflate` | zlib stream (RFC 1950), inflated with `DecompressionStream('deflate')` |
  | `med16` | the terrain codec (§9.3) |
  | `webp`, `jpeg`, `png` | colour images only |
  | `mp3` | audio |

  `meta.type` gives the content type, for example `glb json wasm xml sfc1 f32 u8`.
- **IDAT compression:** zlib level 9 when the entries are raw. Level 1 or stored when the entries are already compressed.
- **Decoding:**
  1. Parse the chunks.
  2. Inflate the concatenated IDAT once.
  3. **Reject any non-zero filter byte.**
  4. Check the magic and version, and **verify the CRC**.

  Entries are decoded lazily in workers.
- **Tests (K0 and G0):**
  - JS→Python and Python→JS round trips through `tests/vectors/sfpk_*.png`.
  - A corruption test: a flipped payload byte must fail the CRC check, and a non-zero filter byte must be rejected.
  - Checksums of every published pack are verified in the gates.

**Rules:**
- **D1.** Numeric data never goes through an image codec, canvas or `createImageBitmap`. That covers heights, SDFs, class IDs, masks, 16-bit fields, indices, meshes and audio sample data. It uses `raw`, `deflate` or `med16`.
- **D2.** Colour images use `webp`, `jpeg` or `png`. They are decoded in a worker with `createImageBitmap(blob, {premultiplyAlpha:'none', colorSpaceConversion:'none'})`.
- **D3.** Every published file is ≤ 14.0 MB.
- **D4.** Published files have standard types only: `.html .js .json .css .png .webp .jpg .mp3 .woff2`. Anything else (`.wasm .glb .bin .xml`) is wrapped in an SFPK `.png`.
- **D5.** Never hand a data URL to a three.js loader. Fetch the bytes, then call `loader.parse()`.

### 9.2 Manifest and indices
- Each producer writes `data/<kind>/manifest.part.json`. K's build merges the fragments into `data/manifest.json`:
  ```json
  {"v":1,"build":"<git-sha>-<iso>",
   "files":{"data/terrain/base.png":{"bytes":7600000,"sha1":"…","kind":"terrain","preload":true,"batch":1}},
   "layers":{"terrain":{"index":"data/terrain/index.png"},"imagery":{"index":"data/imagery/index.png"},
             "surface":{"index":"data/surface/index.png"},"city":{"index":"data/city/index.json"}},
   "credits":[{"what":"…","source":"…","licence":"…"}]}
  ```
- **Index packs** (`kind:"index"`) hold one `deflate` entry, `records`: a struct-of-arrays table sorted by u32 key (§4.4).
  - The header `meta.fields` declares the struct, and `meta.packs` lists the pack paths.
  - Lookup is a binary search, implemented in `src/data/index-reader.js` (K).
- **Record fields:**

  | Index | Fields |
  |---|---|
  | Terrain | `key u32, pack u16, off u32, len u32, minDm i16, maxDm i16, errCm u16, flags u8` |
  | Imagery | `key, pack, off, len, src u8` (bit0 S2★, bit1 EV, bit2 ERI, bit3 SYNTH, bit4 water-capped) |
  | Surface | `key, pack, off, len` |

### 9.3 Terrain tile (`med16`; decoder `src/data/terrain.js`, G)
- Values: `Q = round((h − base) / q)`, where `base` is the tile minimum in q units.
- Encoding: a MED predictor over the 257² grid, then zig-zag residuals, split into 1 or 2 byte planes (lo, hi), then zlib.
- The entry meta is `[q, base, planes]`.
- The decoder outputs `Float32Array(257*257)` in metres NAVD88, row-major from north to south and west to east. Sample (i, j) sits at `x = x0 + j·s, z = z0 + i·s`.
- The decoded output must match the build checksums exactly (the prototype matched 608/608).

### 9.4 VT pages
- **Imagery page:**
  - WebP 272×272, with an 8 px gutter on each side copied from neighbouring pages.
  - Texel (u, v) has its centre at `x = x0 + (u − 8 + 0.5)·texel`, `z = z0 + (v − 8 + 0.5)·texel`.
- **Surface page:** `deflate` raw RGBA8, 136×136 with a 4 px gutter, with channels as in §8.2.

### 9.5 World and water JSON (G)
`data/world.json`:
```json
{"v":1,"proj":"+proj=tmerc +lat_0=37.725 +lon_0=-122.38 +k=1 +x_0=0 +y_0=0 +ellps=GRS80 +units=m +no_defs",
 "root":524288,"earthR":6371000,"waterY":0.93,"magVarDeg":13.5,"tz":"America/Los_Angeles",
 "airports":{"KSFO":{"elevM":0,"tower":{},"beacon":{},
   "runways":[{"id":"01R","opposite":"19L","end":[37.60620279,-122.38114713],"x":0,"z":0,"hdgTrue":27.8,
               "lengthM":0,"widthM":60.96,"displacedM":149.96,"marking":3,"als":0,"reil":1,"tdz":0}],
   "stands":[{"name":"Gate A2","lat":37.613767,"lon":-122.389597,"hdgTrue":113.0}]},"KOAK":{}},
 "spawns":{"KSFO-01R":{"lat":0,"lon":0,"altM":0,"hdgTrue":27.8,"onGround":true}},"defaultSpawn":"KSFO-01R"}
```
(The zeros are placeholders that G fills.)

`data/water/water.json`: `{"lakes":[{"id","type":"lake|reservoir|pond|salt","levelM","polygon":[[x,z],…]}]}`.

### 9.6 City tile SFC1 (entry `meta.type:"sfc1"`, codec `deflate`; decoder `src/data/city.js`, C)
```
Header   'SFC1', u16 version, i32 x0, i32 z0 (tile origin m), u16 tx, ty, counts{buildings, rings, ringVerts,
         tiers, planes, boxes, tins, trees, lamps, roads, roadVerts, beacons}
Building firstRing u32, ringCount u16, style u8, class u8, groundDm i16, firstTier u32, tierCount u16,
         roofType u8, firstPlane u32, planeCount u8, roofSource u8 (0 imagery, 1 own),
         parallaxDx i8, parallaxDz i8 (0.25 m units), flags u16, seed u16
Ring     vertCount u16 + int16 dm deltas (x, z) relative to the tile centre
Tier     ring u32, baseDm i16, topDm i16
Plane    a i16 (×1e-4), b i16 (×1e-4), cDm i16      // h = a·x + b·z + c (tile-local metres)
Box      cx, cz i16 dm, baseDm i16, sx, sz, sy u16 dm, yaw u8
TIN      vertCount u16, triCount u16, int16 dm xyz, u16 indices
Tree     x, z u16 (tile/65536), h u8 (0.25 m), r u8 (0.1 m), species u8, flags u8
Lamp     x, z u16, h u8 (0.1 m), type u8
Road     class u8, width u8 (0.25 m), lit u8, layer i8, vertCount u16, int16 dm deltas
Beacon   x, z u16, yDm i16, type u8
+ separate entry "roof_<tx>_<ty>" (webp, 1 m) for roofSource=own buildings
```
C may refine field widths. Any change goes in `docs/agents/C.md` together with a JS decoder test (`tests/city/`), before B starts.

### 9.7 Meshes (GLB) and animation
- **Conventions:** GLB 2.0, Y-up, metres.
  - Aircraft: +X right, −Z forward, origin at the JSBSim structural reference.
  - Landmarks: local TM frame, with the origin given in the meta.
- **Allowed extensions:** `KHR_mesh_quantization`, `EXT_texture_webp`, `KHR_materials_emissive_strength`, `KHR_texture_transform`. **No Draco, meshopt or Basis** (they need wasm decoders).
- **`anim.json`:**
  ```
  {"v":1,"anims":[{"node","type":"rotate|translate|spin|select|textranslate|material|range|light","prop",
                   "factor","offset","axis":[x,y,z],"center":[x,y,z],"interp":[[in,out],…],"min","max","condition"}]}
  ```
- **`meta.json`:**
  ```
  {"id","name","eye":[x,y,z],"lods":[{"tris","entry"}],"lights":[{"type","pos","dir","cd","color","flash"}],
   "contacts":[{"name","pos"}],"tris","bytes","credits"}
  ```

### 9.8 Airport pack (`data/airport/<icao>.png`, A)
Entries:
- `airport.json`: runways, surface planes, signs, stands, structures, PAPI definitions;
- `pavement.glb` and `markings.glb`;
- `lights.f32`: packed SpriteLight records (§7.10);
- `tex/*` (webp).

### 9.9 Clouds and sky
- `data/clouds/cumulus.png`: an SDF field, raw R8 600×100×600 (`deflate`), with meta `{dims, voxelM, sdfScale}`.
- `data/clouds/noise.png`: Perlin–Worley 128³ RGBA8 and Worley 32³ RGB8.
- `data/clouds/fogflow.png`: 512² u16 top (cm), u8 thickness, u8 density.
- `data/clouds/cirrus.png`: R8 1024².
- `data/sky/stars.png`: f32 records `[raRad, decRad, vmag, bv]`.

### 9.10 Audio (U)
- `data/audio/<set>.png`: SFPK packs with `mp3` entries (mono, 64–96 kbps) and meta `{loop, loopStart, loopEnd, gain}`.
- Decoded with `AudioContext.decodeAudioData`.
- Encoded with PyPI `lameenc`.

### 9.11 FDM (P)
- `data/fdm/jsbsim.wasm.png`: entry `jsbsim.wasm`, codec `deflate`, meta type `wasm`.
- `data/fdm/jsbsim-js.js`: a plain ES module.
- `data/fdm/aircraft.png`: one `deflate` entry per MEMFS path, meta type `xml`.

### 9.12 Scenario JSON (Q; `tools/qa/scenarios/<id>.json`)
```json
{"id":"S1a","title":"SFO 01R lineup, A320 cockpit","preset":"qa","only":null,
 "time":"2026-06-21T10:30:00-07:00",
 "weather":{"preset":"scattered","baseFt":4000,"topsFt":6500,"visKm":40,"wind":[290,12],"seed":7},
 "aircraft":"a320","spawn":null,
 "camera":{"mode":"cockpit","lat":37.60620,"lon":-122.38115,"alongM":150,"alongHdg":27.8,"agl":5.6,
           "hdg":27.8,"pitch":-3,"roll":0,"fovH":60},
 "capture":{"w":1280,"h":720,"depth":true,"ids":true},
 "criteria":["S1a.markings","B3","C4","F1","A1","A2","I1","I2"],"timeline":null}
```
`fovH` is the horizontal field of view in degrees. The camera rig converts it to three's vertical FOV.

### 9.13 Gate spec and gate result
**Spec** (`tools/qa/gates/<task>.json`, Q):
```json
{"task":"T1","role":"T","unit":["node --test tests/terrain"],
 "scenarios":[{"id":"terrain-sfo-1500","size":"640x360"},{"id":"S1b","size":"1280x720"}],
 "criteria":[{"id":"B1","must":true,"scenario":"terrain-sfo-1500","metric":"highpass_std",
              "region":"class:terrain&depth<3000","op":">=","value":4}],
 "budgets":{"trisMain":450000,"drawsMain":10,"programs":60,"frameS":25,"shotS":120},
 "checks":["ownership","csp-grep","no-errors","pack-crc","determinism"]}
```
**Result** (`qa/out/gates/<task>/gate.json`, written by `tools/qa/gate.mjs`):
```json
{"task":"T1","pass":false,"inputsHash":"<sha1>","when":"<iso>","loadavg":2.1,
 "criteria":[{"id":"B1","must":true,"pass":true,"value":5.2,"threshold":">=4","shot":"qa/out/…png"}],
 "budgets":[{"name":"trisMain","value":0,"limit":450000,"pass":true}],
 "unit":[{"cmd":"…","pass":true}],"checks":[{"name":"ownership","pass":true}],
 "changed":["src/terrain/cdlod/select.js"],"regressed":[],
 "timings":{},"errors":[],"warnings":[]}
```
- `inputsHash` is the sha1 over the role's owned file contents, the gate spec and the role's `manifest.part.json`.
- `changed` lists the files changed since the task's last commit. It comes from `tools/ops/changed.sh`, which reviewers read.
- `regressed` lists MUST criteria that fall below their `qa/best` value.
- `gate.mjs <task> --json` also prints a one-line summary, `{task, pass, failed[], regressed[], changed[]}`, for the workflow.
- **The workflow trusts only `gate.json`**, never an agent's self-report.

### 9.14 State files
- **`/home/user/work/v3/state/tasks.json`** (ops and lead): one record per task, `{id, role, phase, lane, deps, status, attempts, rounds, sessions, commits[], gate{pass, inputsHash}, issues[], best}`.
  - `status` is one of `pending building gating reviewing fixing done blocked cut`.
- **`/home/user/work/v3/state/<task>.json`** (the agent): `{task, role, status, updated, next, steps[], jobs[], metrics}`.
  - `status` is one of `in_progress waiting done blocked`.
  - Each step is `{id, desc, status: todo|doing|done|skipped, outputs[], notes}`.
  - Each job is `{name, pid, log, progress}`.
  - The file is written **atomically** (write `.tmp`, then `mv`).
- **`docs/agents/<ID>.md`** (in the repo): the format is defined in §15.4.

---

## 10. Offline pipelines

### 10.1 Rules
- **Invocation:** `python3 tools/pipelines/<p>/run.py --stage <S> [--resume] [--tiles …] [--force]`, or `node tools/pipelines/<p>/*.mjs` for JS generators.
- **Idempotent per unit** (tile, page block, model):
  - outputs are written atomically (`.tmp` then rename);
  - each unit writes a stamp, `<unit>.done.json`, holding the input hashes and the script version;
  - `--resume` skips units with valid stamps.
- **Progress:** `/home/user/work/v3/build/<p>/progress.json` holds `{stage, done, total, eta}`.
- **Stages** end with:
  - `validate`: checksums, coverage, metric gates, budgets;
  - `pack`: SFPK files written into `sfsim/data/<kind>/`, plus `manifest.part.json`.
- **Intermediates** go in `/home/user/work/v3/build/<p>/`. Raw downloads go in `/home/user/work/v3/raw/<source>/` and are deleted after the consuming pipeline's `validate` passes.
- **Remote reads:** pipelines may use HTTP range and COG windowed reads (rasterio `/vsicurl/`, S3 range reads). The "no Range" rule applies only to the runtime app.
- **Sentinel-2** is processed in 1024² blocks: windowed reads of all dates, with a per-block median. Full rasters are never stored.

### 10.2 Background jobs (`tools/jobs/`, G)
- `tools/jobs/run.sh NAME -- CMD …` starts a job under setsid, nohup and `nice -n 15`. It writes `/home/user/work/v3/jobs/NAME/{cmd,pid,log,exit,progress.json}`.
- `tools/jobs/status.sh [NAME]` reports running, done, failed or stalled jobs, with progress.
- `tools/jobs/stop.sh NAME` stops a job.
- `tools/jobs/diskguard.sh` pauses jobs when free disk falls below 3 GB.
- Jobs survive agent death. The next agent attaches to a job or restarts it; a restarted job resumes from its stamps.

### 10.3 Resource caps (shared 4-core machine)
- **Disk** (about 20 GB free at start):
  - LiDAR store ≤ 5 GB;
  - raw downloads ≤ 4 GB at any time;
  - build intermediates ≤ 4 GB;
  - repo data ≤ 0.3 GB;
  - `qa/out` ≤ 1 GB, pruned to the last 3 runs per scenario plus the best;
  - headroom ≥ 3 GB, enforced by the disk guard.
- **Disk you may reclaim:**
  - `research/imagery/{img,lidar}` (1.3 GB), after V2 has extracted its exemplars;
  - `/home/user/tools/chrome-153` (393 MB), which is unused because v3 is WebGL2 only.
- **RAM:**
  - browsers run with `--js-flags=--max-old-space-size=6144`;
  - pipelines stay ≤ 2.5 GB RSS each, processing in tiles or chunks.
- **CPU:**
  - at most 2 background jobs, each with ≤ 2 workers, under `nice -n 15`;
  - `emcc` with `-j2`;
  - at most 2 browsers machine-wide, through the flock slots `/home/user/work/v3/locks/browser.{0,1}`.

### 10.4 Pipeline table
| Pipeline (owner) | Inputs | Outputs | CPU | Phase |
|---|---|---|---|---|
| common, jobs (G) | – | `tm.py sfpk.py tiling.py stamps.py heights.py aptdat.py raster.py`, `tools/jobs/*` | – | Ph0 |
| raw fetch (G, background) | Overture (row-group reads), EV regions, ERI COGs, DEM sources | `/home/user/work/v3/raw/**` | 1–2 h, network | Ph0 |
| LiDAR store (G, background) | EPT depth 8: SF_1_B23, CaliforniaGaps_3_B23, AlamedaCo_*_2021, NoCal_Wildfires_B5b_QL1_2018 | `build/lidar/*.npz` (≤ 5 GB) | 2–3 h | Ph0 |
| terrain, masks, airport base, world (G) | CUDEM, 3DEP, terrarium, BlueTopo, USGS 1 m, WorldCover, Overture water and land use, apt.dat | `data/terrain/*`, `data/water/*`, `data/world.json`, `build/airport/*`, `build/masks/*` | ~1.5 h | Ph1 |
| stars (R) | Yale BSC | `data/sky/stars.png` | min | Ph1 |
| imagery, surface (V) | S2 (windowed), EV, ERI, masks, Overture | `data/imagery/*`, `data/surface/*`, `coverage.tif`, map mosaic | ~3 h | Ph2 |
| detail (T) | ERI exemplars + procedural | `data/textures/detail*.png` | 15 min | Ph2 |
| fdm (P) | JSBSim + emsdk 6.0.10 | `data/fdm/*` | 15–25 min | Ph3 |
| models (M) | FG c172p, A320-family, f16, AI | `data/models/*` | ~30 min per aircraft | Ph3, Ph11 |
| airportgen (A) | `build/airport/*` | `data/airport/*` | 10 min | Ph4 |
| water textures (W) | procedural | `data/textures/water*` | min | Ph4 |
| city (C) | Overture, LiDAR store, heights, coverage | `data/city/*` | ~1.5 h | Ph5 |
| audio, ui (U) | FG sounds, Inter | `data/audio/*`, `data/ui/*` | 10 min | Ph5, Ph12 |
| clouds, fogflow (S) | procedural + terrain | `data/clouds/*` | min | Ph7, Ph9 |
| facades, trees (B) | procedural + headless bake page | `data/textures/{facades,trees}*` | 20 min | Ph7, Ph9 |
| landmarks (L) | parametric | `data/landmarks/*` | min | Ph8 |
| SYNTH (V) | LiDAR store, registered footprints and roads (C), S2★, ERI exemplars | updated imagery and surface | ~1.5 h | Ph8 |
| traffic (X) | roads, airport | `data/traffic/*` | 10 min | Ph11 |

---

## 11. Budgets (gated by `tools/build.mjs`, `tools/qa/budget.mjs` and the task gates)

### 11.1 Download, files, preload (the one table; `build.mjs` enforces it)
| Bucket (owner) | MB | Files | Preload MB |
|---|---|---|---|
| Code: artifact page, `app.js` (three, app, worker strings, shaders), CSS, fonts (K, U) | 3.0 | ≤ 5 | 3.0 |
| FDM: wasm 1.7 + XML 0.6; JS fallback 3.9 loaded on demand (P) | 6.2 | 3 | 2.3 |
| Terrain (G) | 46.0 | ≤ 28 | 15.0 |
| Imagery, including the map mosaic (V) | 84.0 | ≤ 45 | 8.0 (L0–L7 base + SFO) |
| Surface (V) | 6.0 | ≤ 6 | 1.5 |
| City (C) | 25.0 | ≤ 14 | 0 |
| Airports (A) | 4.0 | ≤ 3 | 3.0 (KSFO) |
| Landmarks (L) | 4.0 | ≤ 3 | 0 |
| Aircraft and AI airliners (M) | 18.5 | ≤ 10 | 6.0 (C172P) |
| Clouds and sky (S, R) | 6.0 | ≤ 6 | 5.0 |
| Textures: detail 3, facades 2, trees 1.5, water 0.5 (T, B, W) | 7.0 | ≤ 8 | 3.5 |
| Audio (U) | 4.0 | ≤ 4 | 1.0 |
| Traffic (X) | 1.5 | ≤ 3 | 0 |
| Manifest, indices, world and water JSON, credits | 1.5 | ≤ 8 | 1.5 |
| **Total** | **216.7** | **≤ 146** | **≈ 49.8** |

**Gates:**
- **total ≤ 225 MB** (hard) and **files ≤ 250** (hard);
- every file ≤ 14.0 MB;
- preload ≤ 50 MB;
- each bucket ≤ its row, plus 10% tolerance, after which the lead must rebalance;
- publish batches ≤ 60 MB and ≤ 250 files each (§13.3).

### 11.2 Per frame at high (= the QA preset), on the 8 standard poses
| System (owner) | Main triangles | Shadow triangles | Draws (main + shadow) | GPU ms, reference GPU estimate |
|---|---|---|---|---|
| Terrain and horizon (T) | 0.45 M | 0.10 M | ≤ 10 | 1.8 |
| Water + planar reflection ½ (W) | 0.15 M + 0.20 M | – | ≤ 6 + 50 | 1.0 + 1.2 |
| City buildings (B) | 0.95 M | 0.40 M | ≤ 150 | 2.5 |
| Trees (B) | 0.30 M | 0.10 M | ≤ 40 | 0.9 |
| Landmarks (L) | 0.25 M | 0.10 M | ≤ 60 | 0.6 |
| Airport (A) | 0.15 M | 0.05 M | ≤ 40 | 0.5 |
| Aircraft and cockpit (M) | 0.25 M | 0.10 M | ≤ 150 | 0.8 |
| Traffic (X) | 0.10 M | 0.03 M | ≤ 20 | 0.3 |
| SpriteLights (≤ 150k) and ThinLines (R; all producers) | 0.30 M | – | ≤ 24 | 0.5 |
| Clouds and fog (S) | – | – | ≤ 6 | 2.5 |
| LUTs, AP, GTAO, compose (R) | – | – | ≤ 15 | 1.0 |
| Post: AA, bloom, exposure, tonemap, upscale (R) | – | – | ≤ 25 | 1.4 |
| **Total** | **≤ 3.1 M** | **≤ 0.9 M** | **≤ 700** | **≤ 15.0 (60 fps at 1080p)** |

**Other limits:**
- **Grand total ≤ 4.0 M triangles.**
- **Programs:** ≤ 60, target 48.
- **GPU memory:** high ≤ 1.2 GB, medium ≤ 700 MB, low ≤ 400 MB.
- **JS heap:** ≤ 900 MB on high. The pack cache is 256 MB and CPU height tiles ≤ 64 MB.
- **Main-thread CPU:** ≤ 6 ms per frame. Physics ≤ 0.8 ms (A320 in JS), systems ≤ 2, submission ≤ 3, UI ≤ 0.3. No long task > 30 ms after boot.
- **Ultra** may use up to 8 M triangles and 1,200 draws. It is checked by counters only.

### 11.3 SwiftShader QA budgets (measured basis: research/rendering §2 and §6)
| Run | Size | Limit |
|---|---|---|
| Hello (boot and 1 frame of a trivial scene) | 640×360 | ≤ 20 s |
| Module harness (`only=` subset) | 640×360 | frame ≤ 8 s; ≤ 45 s end to end |
| **Integrated scenario at high** | 1280×720 | boot ≤ 30 s (compile ≤ 15) + settle ≤ 30 s + frame ≤ 25 s + capture and metrics ≤ 10 s; **≤ 120 s hard**, target ≤ 100 s |
| `qa-temporal` (TAA and temporal clouds, 8 warm frames) | 640×360 | ≤ 90 s |
| Timeline pop test (12 frame pairs along a 60 s path) | 480×270 | ≤ 4 min (milestones only) |
| Scenario suite (10 cards, one boot) | 1280×720 | ≤ 20 min |
| Budget poses (8 poses × high and medium, counters) | 640×360 | ≤ 8 min |
| Physics Node suite (3 aircraft × 2 builds) | – | ≤ 2 min |
| CSP matrix (§12.4) | 640×360 | ≤ 4 min |
| E2E on `dist/`, including a 10-minute renderless soak | 960×540 | ≤ 20 min |

- **K0b re-measures the cost model** (triangles/s with three's standard PBR and with patched materials) and records it in `docs/agents/K.md`. If it is below 0.2 M triangles/s, the lead revisits §11.2 before R1 starts.
- **Timing gates record `loadavg`.** With background jobs running (load > 3), time limits are multiplied by 1.5 and the result is flagged "under load". The final E2E runs with no background jobs.

---

## 12. Testing and QA

### 12.1 QA mode (`?qa=1&scenario=<id>&w=&h=`)
QA mode differs from user mode in these ways:
- The loop is `manual`. Boot never awaits rAF.
- The preset is `qa`, which is high minus temporal effects (§7.13).
- UI is hidden unless `ui=1`. Audio is off.
- The clock is virtual, and time and seeds are fixed.
- SMAA replaces TAA, with zero jitter.
- Clouds update every pixel at ½ resolution, and all cascades render every frame.
- Exposure is metered within the same frame. Dynamic resolution is fixed at 1.0.
- The MRT class-ID attachment is on. A one-time parity test checks that the colour output is identical with and without it.

**Determinism:** two runs of the same scenario must reach PSNR ≥ 50 dB.

### 12.2 `window.__sim` (K, `src/core/qa.js`)
```js
__sim = { ready, phase /* boot|ready|error */,
  load(scenario|id) -> Promise,            // aircraft, spawn/pose, time, weather, preset, only
  pose({...}), time(iso), weather({...}),
  settle({maxMs: 30000, sleepMs: 150}) -> {ms, rounds, pending},     // renderless (§6.8)
  render({frames: 1}) -> {ms, passes: [{name, ms, tris, calls}], info},   // GL-synced timing
  capture({depth: true, ids: true}) -> {color: pngBase64, depth: pngBase64 /* linear m, f32 packed in RGBA8 */,
                                        ids: pngBase64 /* R8 class ids §7.3 */, meta},
  stats() -> {counters per system and pass, programs, pools, gpuMemEstimate, heap, pending, frameJsMs},
  errors(), warnings(),
  advance(seconds),                         // physics + update only, no render
  timeline({path, durationS, pairs, w, h, latency:'production'}) -> frame pairs for pop metrics,
  gpuReset(), selftest() }
```
`meta` contains:
- the camera view and projection matrices, pose, `fovH`;
- sun direction, EV100 and preset;
- counters and timings;
- the number of visible stars;
- the scenario ID and build.

Metrics use the matrices to project known world points, such as PAPI positions and landmark tops.

### 12.3 Tools (K owns the runners; Q owns scenarios, gates and metrics)
- **`tools/serve.mjs`**: serves the dev tree or `dist/`. Options:
  - `--csp none|strict|wasm|strict-nostyle`, where:
    - `strict` = `default-src 'self'; script-src 'self' 'unsafe-inline' blob: data:; worker-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self' blob: data:; media-src 'self' blob: data:; font-src 'self' data:`;
    - `wasm` = strict plus `'wasm-unsafe-eval'`;
    - `strict-nostyle` drops `style-src 'unsafe-inline'`.
  - `--no-workers`: workers are blocked.
  - `--port`.

  In dev mode, serve.mjs bundles `app.js` with esbuild on request, so dev, harness and dist run the same code path.
- **`tools/qa/shot.mjs`**:
  - Arguments: `--scenario <id> | --query "<qs>"`, `--size 1280x720`, `--dist`, `--csp`, `--out qa/out/<run>/`, `--timeout 120`.
  - It launches `/opt/pw-browsers/chromium-1194/chrome-linux/chrome` with `--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --no-sandbox --js-flags=--max-old-space-size=6144`.
  - It takes a flock browser slot first.
  - An init script replaces rAF with `setTimeout(cb, 16)` as a safety net.
  - It runs `load → settle → render → capture`, then writes `<id>.png .depth.png .ids.png .json`, runs the metrics and prints a one-line JSON summary.
- **`suite.mjs`**: several scenarios in one boot.
- **`gate.mjs <task>`**: §12.8.
- **`budget.mjs`**: §12.5.
- **`timeline.mjs`**: the H1, E5 and D2 pop tests. 12–20 frame pairs 1/30 s apart along a scripted 60 s path at 140 kt and 1,500 ft over SF. Streaming between pairs runs renderless at production rate limits, for the elapsed virtual time.
- **`csp-matrix.mjs`**, **`artifact-sim.mjs`**, **`e2e.mjs`**: §12.4.
- **`contact.mjs`**: a contact sheet of the latest or best shots, used for reviews and previews.

### 12.4 Robustness, host and delivery tests (K)
- **CSP matrix** on `dist/`:

  | Variant | Expected FDM / behaviour |
  |---|---|
  | `none` | wasm |
  | `strict` | the **JS FDM** is chosen and flies |
  | `wasm` | wasm |
  | `strict-nostyle` | CSSOM fallback styles apply |
  | `--no-workers` | the main-thread shim is used |

  Every variant must show **zero CSP violations and zero non-origin requests**.
- **Depth paths:** `?depth=log` passes the smoke test. `?safe=1` renders.
- **Failure handling:**
  - `WEBGL_lose_context` lose and restore recovers.
  - A deleted pack falls back to the parent level with a warning and no error.
- **`artifact-sim.mjs`**:
  - A parent page on origin A embeds an iframe from origin B (another port).
  - The iframe serves `dist/artifact.html` wrapped in a foreign skeleton, at a non-root path (`/x/y/artifact-123/`), under the strict CSP, with `sandbox="allow-scripts allow-same-origin"`.
  - A variant without pointer lock or fullscreen permissions checks graceful degradation.
- **`e2e.mjs`** on `dist/` inside artifact-sim, driven by real keyboard and mouse events:
  1. menu, then C172P at 01R;
  2. takeoff roll, rotation (≈ 55 kt), climb to 1,500 ft and a turn (`advance()` plus periodic frames);
  3. A320 and F-16 airborne spawns;
  4. time and weather switches;
  5. every camera mode;
  6. `V` hides the UI;
  7. a preset switch;
  8. context loss and restore;
  9. a **10-minute renderless soak** with heap growth ≤ 10%.
- **Grep gates** on `src/` and `dist/app.js`:
  - `eval(`, `new Function`, string `setTimeout` or `setInterval`;
  - `Math.random` in `src/`;
  - `http(s)://` outside credit strings;
  - `document.baseURI` used as the primary base.

### 12.5 Budget poses (`budget.mjs`)
- **8 standard poses:** S1a, S1b, S1c, S2a, S3a, S3b, S4a and downtown at 1,500 ft, each at **high** and **medium**.
- For each pose: renderless settle, then 1 frame.
- **Counters:** triangles (main, shadow, reflection, sprites), draws, programs, pool occupancy, GPU memory estimate, JS frame ms excluding render, and pending.
- Results are compared with §11.2, and the gate fails on any overflow. This gates the presets users run, even though only `qa` (= high) is rendered for pictures.

### 12.6 Metrics (Q, `tools/qa/metrics/`)
**Promoted:** `msfs_metrics.py` (`sky_gradient`, `aerial_perspective`, `warmth`, `point_lights`, `boundary_fractal_dim`, `cloud_shading_range`, `temporal_pop`, `grain`) and `test_metrics.py`.

**New:**

| Metric | Criteria |
|---|---|
| `highpass_std` | B1, C2 |
| `dark_blob_fraction` | B2 |
| `edge_step` | B3 |
| `silhouette_px` | B5, against an offline ray-cast DEM horizon from the same pose |
| `glitter_ratio` | F2 |
| `fresnel_delta` | F1 |
| `edge_alpha` | F3 |
| `bay_color` | F4 |
| `autocorr_peak` | F5 |
| `streak_ratio` | G7 |
| `lit_fraction` and `cct` | G3 |
| `segment_lit_fraction` | G2, using C's roads projected with the meta matrices |
| `papi_visible` | G6 |
| `deck_top_std` and `fog_visibility` | E3, E4 |
| `base_flatness` | E1 |
| `star_count` | A6 |
| `ui_pixels` | K1 |
| `color_de` | C3, at the projected GGB tower faces |

**Entry point:** `run.py --scenario <id> --shot <prefix>` writes `metrics.json` with per-criterion pass/fail and values, in under 2 s per frame.

### 12.7 Scenario cards and module presets (Q writes `tools/qa/scenarios/*.json`)
**Integrated cards** (poses exactly as in research/msfs, 1280×720, `fovH` 60):

| Card | Pose |
|---|---|
| S1a | 01R lineup, A320 cockpit. M1 uses a C172P variant, `S1a-c172`. |
| S1b | External orbit 2 nm past the 19L end. |
| S1c | 3,000 ft looking at downtown from 13 km. |
| S2a | Golden Gate backlit. |
| S2b | Golden Gate front-lit, from Battery Spencer. |
| S3a | Downtown at night from over the Bay. |
| S3b | City carpet from the 28L approach. |
| S4a | Karl from above the Marin Headlands. |
| S4b | Inside the fog on the bridge deck. |
| S4c | Under the deck. |

**Module presets** (640×360; `only=` subsets):

| Preset | Systems | Criteria |
|---|---|---|
| `hello` | core | boot ≤ 20 s |
| `sky-noon`, `sky-golden`, `sky-night` | render | A1, A3, A4, A6, A7, warm glow |
| `ap-bands` | render, terrain | A2 |
| `terrain-sfo-1500`, `terrain-twinpeaks`, `terrain-fl100` | render, terrain | B1, B3, B5, H2, H3, horizon |
| `water-glitter`, `water-ggb-refl`, `water-night` | + water (+ landmarks, city) | F1–F5, G7 |
| `clouds-side`, `clouds-backlit`, `clouds-temporal` | + sky | E1, E2, E5, A7 |
| `fog-karl-top`, `fog-inside` | + sky, landmarks | E3, E4 |
| `city-downtown-oblique`, `city-residential`, `city-night`, `trees-ggpark` | + city | C1, C2, C4, D1, D2, G1–G3, G5, H3 |
| `ggb-noon`, `baylights-2km` | + water, landmarks | C3, G4, G5 |
| `sfo-01r-day`, `sfo-01r-night`, `sfo-papi-5km` | + water, airport | S1a markings, G6 |
| `cockpit-c172`, `cockpit-a320`, `exterior-night` | + flight, models | I1, I2, I4 |
| `traffic-freeway-night` | + city, traffic | S3a streams |
| `ui-panels` | full, `ui=1` | K1, K2, K3 |

### 12.8 Gates, review, best version
**`gate.mjs <task>`** runs, in order:
1. the spec's unit commands;
2. the checks: ownership, CSP grep, no errors, pack CRC, determinism (where listed);
3. the harness and scenario shots;
4. the metrics;
5. the budgets.

It writes `gate.json` (§9.13). The gate passes only when every MUST criterion, budget and check passes.

**Adversarial review (Q, fresh context, after every gate pass; PLAN §1):**
- Q re-runs the shots itself. It never trusts the builder's PNGs.
- It looks at every image and judges it against the MSFS bar, including the "what NOT to copy" anti-criteria.
- It checks contract compliance: APIs, ownership, budgets, CSP-safety, degradation without data, and docs.
- It tries to break the module: missing data, `only=` subsets, odd poses and times.
- It files `docs/issues/NNN-<ID>-<criterion>.md` with:
  - severity MUST or SHOULD;
  - evidence (shot path, metric value);
  - expected versus actual;
  - a suggested fix.

  **Q may file a MUST issue for a frame that "does not read as MSFS" even when every metric passes**, with a concrete visual reason.

**Best-version store:**
- `qa/best/<criterion>.json` holds `{value, task, commit, shot, when}`.
- `qa/history/<scenario>.jsonl` appends every run.
- A fix or redesign that lowers a MUST criterion below its best passing value, or below its threshold, is **reverted** by ops (`tools/ops/revert.sh`). The issue then moves to the next design on the ladder (§14.2).

**Attempts:** at most 3 fix rounds per issue. After that, use the redesign ladder, or document the shortfall with evidence in `docs/reviews/`.

### 12.9 Unit and data tests
- **`node --test tests/<role>/`:**
  - geo against the pyproj vectors;
  - SFPK round trip and corruption;
  - the terrain, city, airport and VT index decoders against checksums;
  - LOD and page selection;
  - spawns;
  - the assists' control laws.
- **Ground agreement:** `ground.renderedHeightAt(x, z)` (T's CPU replica of the selected CDLOD node and its morph) compared with `world.getGround` along the 01R and 28R centrelines must be ≤ 5 cm. A depth capture spot-checks 3 points.
- **Python:** each pipeline's `validate` stage.
- **Physics:**
  - the Node flight suite (takeoff, climb, cruise, 30° turn, approach and landing, clean and landing-configuration stalls; plus F-16 supersonic) for 3 aircraft × wasm and JS, with **identical results**;
  - the depth gate on the JS build.

---

## 13. Delivery as a claude.ai web artifact

### 13.1 Build (`npm run build` → `dist/`, K)
`dist/` contains:
- **`artifact.html`**, the published page. It is a content-only fragment: `<title>`, an inline `<style>`, a root `<div>` and `<script type="module" src="app.js">`. The host wraps it in its own skeleton.
- **`index.full.html`**, a full document for static hosting and local tests.
- **`app.js`**: esbuild, ES2022, minified. three is pinned. Worker IIFE strings and shaders are inlined.
- **`data/**`**: copied; any non-standard type is wrapped in SFPK (D4).
- **`data/manifest.json`**, merged from the fragments.
- **`files.json`**: the published path → source mapping.
- **`build-report.json`**: sizes, counts and CRCs against §11.1. **The build fails on any overflow.**

### 13.2 Before any publish (milestones and final)
All of these must pass on `dist/`:
- `csp-matrix`;
- `artifact-sim`;
- `e2e` (the soak only for the final publish);
- `budget`;
- build limits.

### 13.3 Publish plan (`tools/publish-plan.mjs` → `dist/publish-plan.json`)
Batches are ≤ 60 MB and ≤ 250 files, all published to **one artifact URL**:

| Batch | Contents |
|---|---|
| 1 | Page, `app.js`, wasm FDM, manifest and indices, and the preload set. The app works on its own at reduced detail. |
| 2 | SF imagery and the SF city. |
| 3 | Bay terrain and imagery, periphery, landmarks, A320, F-16, the JS FDM, traffic. |
| 4 | Everything else. |

**The lead publishes** with the Artifact tool:
1. The first publish sends the page plus batch 1 and creates the artifact.
2. Each later publish passes the same `url` and its batch. Files left out are kept.
3. After every publish, an Artifact files listing is compared with the manifest (count and bytes). Missing files are republished.

### 13.4 Milestones and previews
| Milestone | Content | Phase |
|---|---|---|
| **M1 "flyable SFO"** | C172P at 01R; terrain and imagery around SFO; water; airport; sky | Ph6 |
| **M2 "whole world"** | City day and night, clouds, Karl, landmarks, SYNTH | Ph10 |
| **M3 "final"** | Everything, after the QA loop | Ph15 |

Each milestone is a private publish plus a contact sheet of the scenario shots, sent by the lead. The real host cannot be tested from this container (claude.ai is unreachable), so `?selftest=1` on the published page is how the user or reviewer confirms host behaviour.

### 13.5 Licences and credits
The bundle is GPL-2.0-compatible: it includes FlightGear aircraft, sounds and apt.dat.

| Source | Licence and attribution |
|---|---|
| FlightGear aircraft, sounds, apt.dat | GPL-2.0 |
| JSBSim and its c172p and f16 | LGPL-2.1 |
| Satellogic EarthView | CC-BY 4.0: "Satellogic EarthView" |
| Sentinel-2 | "Contains modified Copernicus Sentinel data 2024–2026" |
| ESA WorldCover | CC-BY 4.0 |
| Overture | ODbL / CDLA-Permissive-2.0: "© OpenStreetMap contributors, Overture Maps Foundation" |
| NOAA ERI, CUDEM, BlueTopo; USGS 3DEP and LiDAR | public domain |
| AWS Terrain Tiles | attribution per their sources |
| Yale BSC | public domain |
| Inter | OFL |
| three.js, fflate | MIT |
| earcut | ISC |
| mapbox/martini port | ISC |

K compiles `CREDITS.md` from the Credits sections of `docs/agents/*`. U shows the in-app credits from the manifest.

### 13.6 Commit and push (ops only)
- `tools/ops/commit.sh <task> <ID> "<summary>"` adds only the role's owned globs and `docs/agents/<ID>.md`. Data is added only with `--with-data`, at milestones.
- The commit message is `v3 <task>: <summary>`, followed by the attribution trailer from `tools/ops/trailer.txt`.
- Pushes happen at milestones and at the end, to `claude/quirky-pascal-9eqwaq`.

---

## 14. Fidelity upgrades, redesign ladder, cut lines

### 14.1 Gated upgrades (A's NEW techniques)
Each upgrade stays behind its flag, default **off**, until:
- its harness metric passes; and
- the integrated cards show no regression on any MUST criterion.

| # | Upgrade (owner) | Flag | Passes when | Shipping fallback |
|---|---|---|---|---|
| U1 | AP froxels shadowed by clouds and terrain, giving god rays (R) | `ap.shadowed` | S2a and S4a show shafts; A7 grain ≤ 0.8; QA frame +≤ 2 s; ultra only | unshadowed AP |
| U2 | Terrain horizon shadows from a worker sweep, 2048² ±64 km plus 1024² ±8 km (R) | `shadows.terrain` | golden-hour valleys shadowed beyond 8 km; no banding or acne | CSM only |
| U3 | EV LiDAR de-shadowing with each acquisition's sun vector (V) | `imagery.deshadow` | B2 < 3% on the EV waterfront; ΔE ≤ 6 against S2★ | tower-lean exclusion only |
| U4 | EV roof parallax offsets for SN27 lean (V + C) | `city.roofParallax` | C1 ≤ 2 m on EV buildings of 8–30 m | `roofSource=own` for EV buildings ≥ 8 m |
| U5 | Paint SDF from LiDAR intensity at 0.5 m, central SF (V; T samples it) | `surface.paint` | lanes and crosswalks visible at 300–1,000 ft; no paint on roofs; ≤ 3 MB | SYNTH paint only |
| U6 | SYNTH at 0.5 m in the dense core (V) | budget | B1 at 1,000 ft improves | 1 m |
| U7 | ERI 0.25 m showcase (V) | budget | fits §11.1 | 0.5 m |
| U8 | Second cumulus field variant (S) | budget | E1 variety; ≤ 1.5 MB | one field with threshold variety |
| U9 | Ultra extras: AP 32²×64, larger planar reflection set (R, W) | ultra | counters within ultra budget | high settings |

### 14.2 Redesign ladder (each step is used in order, one at a time, after 3 failed fix rounds)
| Module | Failure | Next designs |
|---|---|---|
| K / QA | integrated shot > 120 s | fewer programs; split settle; integrated QA at 960×540 with pixel thresholds scaled (documented) |
| R | shadows too slow or acne | far cascade every 4th frame (user); 3 cascades + baked AO + contact darkening |
| R | halos too big (G1) | lower bloom mix; clamp per-light energy |
| T | VT page-table defects or seams | **node-bound pages** (per-node imagery layer and sub-rect, with imagery-driven subdivision) |
| T | pops or blur | more VT layers; lower error threshold; fades of 0.6 s |
| V | SYNTH reads as CG at 1,000 ft | 0.5 m bake with stronger exemplar statistics; then S2★ plus vector-painted roads and sidewalks from Overture |
| V | EV leaning towers or shadow blobs | widen the exclusion (h > 8 m); then SYNTH over the whole SN27 downtown fringe |
| V | B3 seams | 96 m feather; 5-level Laplacian; colour anchor σ 50 m |
| W | FFT cost or tiling | 2 cascades; then a Gerstner sum plus normal maps with the same shading |
| W | reflection cost | REFLECTION layer reduced to landmarks; then a probe on high |
| S | sphere look | stronger erosion; second field; then noise-only Nubis at ¼ resolution |
| S | too slow | ¼ resolution, 128 steps; empty-space skip tuning |
| S | Karl reads cumuliform or flat | tune top noise; then a 2.5D heightfield deck |
| C | noisy tiers | 1.0 m simplification; single refinement pass; Overture height for failed buildings |
| B | facade aliasing | more mip bias; larger style tiles |
| B | too many draws | per-L8 merges; fewer sub-chunks |
| B | too many tree triangles | impostors from 200 m; 60-triangle crowns |
| B | night blobs (G1, G2) | smaller sprite cap; intensity-conserving subsampling |
| L | Bay Lights read as sheets | fewer LEDs per cable; energy cap (G4 count) |
| A | marking z-fighting or aliasing | sorted decal pass with depth bias; SDF width clamp |
| P | A320 tuning misses its bands | JSBSim's own LGPL A320 with FlightGear visuals |
| P | wasm blocked | JS build (automatic) |
| M | cockpit too heavy | merge static meshes; texture atlas; panel LOD |
| X | cost | lights-only traffic beyond 1 km; fewer cars |
| Delivery | over budget | drop the ERI showcase (−6 MB), F-16 (−3), periphery (−5), the second cloud variant, SYNTH L12 |

### 14.3 Cut lines (lowest fidelity loss first) and never-cut list
**Cut in this order:**
1. F-16.
2. Boats.
3. Any gated upgrade that fails its harness (it stays off).
4. Periphery buildings, reduced to Oakland downtown only.
5. The 0.25 m showcase, reduced to 0.5 m.
6. Planar reflection on high, replaced by the probe (ultra keeps it).
7. AI airliners in flight, reduced to parked only.

**Never cut:**
- the per-page best-source imagery VT;
- voxel cumulus and the Karl deck;
- the LiDAR city with facades and night lighting;
- the landmarks: GGB, Bay Bridge and the Bay Lights, Salesforce, Transamerica, Coit, Sutro, Ferry Building, Alcatraz;
- photometric lighting, AP and CSM;
- JSBSim with the JS fallback;
- KSFO with FAA markings and lights;
- traffic light streams;
- QA mode.

---

## 15. Agent working rules (every agent, every session)

### 15.1 Session protocol
**At the start**, read in this order:
1. Your task brief in `PLAN.md`.
2. The sections of this file that the brief lists, plus §15.
3. `docs/agents/<ID>.md`: Status and Resume.
4. `/home/user/work/v3/state/<task>.json`. If it is missing, create it from the brief's steps.
5. Open issues for your role (`docs/issues/*-<ID>-*.md` with status `open`).
6. `tools/jobs/status.sh` for your jobs.

Continue from the first step that is not done. Never redo a done step unless its stamp is invalid.

**During the session:**
- Work one step at a time.
- After each step, and **at least every 20 minutes**, do two things:
  - update the state JSON atomically (write `.tmp`, then `mv`);
  - append a `CKPT <iso-time> <task>/<step> <result>` line to `docs/agents/<ID>.md`.
- Get timestamps from `date -Is`.

**At the end:** stop at **≤ 70 min (hard limit 75)** or when `node tools/qa/gate.mjs <task>` passes, whichever comes first. Before you stop:
- set `status` and `next` in the state JSON;
- update Status and Resume in `docs/agents/<ID>.md`, with `NEXT:` naming the exact command, file and step;
- close your browsers;
- leave only recorded jobs running.

Then return the JSON in §15.10.

### 15.2 The shared machine (4 cores, 15 GB RAM, about 20 GB free disk, no GPU)
- Up to 2 agents share the machine with background jobs.
- **Browsers:** run them only through `tools/qa/*.mjs`, which takes a flock slot (2 machine-wide). Never launch Chromium directly. Set Bash timeouts ≥ 600000 ms for shots.
- **Heavy CPU work:** `nice -n 15`, ≤ 2 workers, ≤ 2.5 GB RSS, processed in chunks. Check `free -g` and `df -h` before big steps.
- **Disk:** follow the caps in §10.3. Delete raw downloads after validation.
- **Where you may write:**
  - your owned repo paths;
  - `/home/user/work/v3/{build,raw,jobs,state,locks}`;
  - your scratch directory `/home/user/work/v3/tmp/<task>/`.
- **Network:** reachable sources only. Retry with backoff, and use ≤ 8 parallel range reads.
- Never kill processes you did not start.

### 15.3 Git and ownership
- **Builder and reviewer agents never type git commands**, not even read-only ones.
  - K's tools may run read-only git internally: `gate.mjs`, `check-ownership.sh` and `changed.sh`.
  - Only the ops agent runs the mutating scripts: `commit.sh`, `revert.sh` and `push.sh`.
- Edit only the paths your role owns (§5.2, `tools/ops/owners.json`). The ownership check fails your gate otherwise.
- Never modify another role's file, even to fix it. File a request or an issue instead.
- Never edit `ARCHITECTURE.md` or `PLAN.md`.

### 15.4 `docs/agents/<ID>.md` template
```
# <ID> — <role>
## Status          one line per task: id, status, last gate (pass/fail, date)
## Resume          NEXT: <exact next action>; partial outputs; running jobs (name, pid, log)
## Checkpoints     CKPT <iso> <task>/<step> <result>   (append-only)
## API             exports, events, uniforms, data used by others (must match ARCHITECTURE.md)
## Data & regenerate   commands that rebuild every output from scratch
## Performance     measured numbers (ms, triangles, draws, MB)
## Known issues    with issue ids
## Requests        REQ-<ID>-<n> to <ROLE>: … (open/done)
## Contract proposals
## Credits         source, licence, attribution text
```

### 15.5 Resumability
- Every step must be safe to re-run:
  - it checks for existing outputs and stamps;
  - it writes atomically;
  - it never assumes in-memory state from an earlier session.
- A session can be killed at any second. If a kill could leave a half-written file that a later step trusts, the design is wrong. Fix the design.

### 15.6 Economy (the usage allowance is tight)
- **Read only what you need:** the listed sections and your own files. Use `grep`/`head` on anything else. Never `cat` large files, logs, binaries or minified code. Cap outputs (`| head -50`).
- **No sub-agents or workflows** inside a task.
- **Shots:**
  - Iterate on module presets at 640×360 with `only=`, not on integrated shots.
  - Take ≤ 30 shots per session, batching poses in one boot (`suite.mjs`).
  - Prefer Node or Python tests where they suffice.
- **Don't wait** idle for jobs. Do another step, or end with `status: waiting`.
- **Don't re-measure** what the research already measured. Use the numbers in the reports.
- **Fix root causes.** After two failed attempts at the same problem, record the evidence and move on; the review loop decides what happens next.
- Final message: the JSON in §15.10, ≤ 200 words.

### 15.7 Quality bar and honesty
- **The bar is MSFS** (research/msfs TOP-10 and criteria). Passing metrics is necessary but not sufficient.
  - Look at every shot you take (Read the PNG).
  - Judge honestly whether it reads as MSFS.
  - Record shortfalls.
- **Never game a metric.** That means:
  - no special cases for QA scenes;
  - no thresholds hard-coded into product code;
  - no QA-only rendering paths beyond §7.13's temporal differences.
- **Degrade gracefully** when optional inputs are missing. Your module must run with `only=<you>,render` and inside the full app.
- Respect §11 budgets and report measured numbers.

### 15.8 Requests, issues, contract proposals
- **Requests** go in your Requests section with a temporary shim on your side.
- **Issues** live in `docs/issues/` and are filed by Q. Owners never edit them. Owners record resolutions in their own Status section, quoting the issue ID. Q closes issues after verification.
- **Contract changes** are proposed in your docs (§0.3).

### 15.9 Reuse and licensing
- **From scratch.** Never copy, or read in order to copy:
  - v2 code from git history (`527b0be`);
  - `research/physics/build/{build-jsbsim.sh,jsbsim_bind.cpp}`;
  - `research/physics/test/v2/`;
  - `research/rendering/v2/`.

  Knowledge from the reports is fine.
- **v3 prototypes that may be promoted** (copied and adapted, with a note in your docs):

  | Research folder | Files |
  |---|---|
  | `elevation/proto/` | `build_packs.py`, `decode_test.mjs` |
  | `city/` | `ept_fetch.py`, `ovt_scan.py`, `ovt_fetch.py`, `tiers.py`, `refine.py`, `roofs.py`, `rooftin.py`, `trees.py`, `martini.py`, `sfsize.py`, `rasters*.py`, `export.py` |
  | `imagery/` | `fetch_imagery.py`, `lidar_raster.py`, `ept.py`, `synth.py`, `compare.py`, `metrics.py`, `common.py` |
  | `rendering/clouds/` | `gen_noise.py`, `gen_field.py`, `clouds.html` |
  | `physics/build/` | `compile.sh`, `link-js.sh`, `build-js-fallback.sh` |
  | `physics/test/` | `server.mjs`, `run.mjs`, `page.html`, `fdmtest.mjs`, `depth.mjs`, `nest.html` |
  | `msfs/` | `msfs_metrics.py`, `test_metrics.py`, `refcalc.py` |
- **npm packages:** only `three@0.186.1`, `esbuild`, `playwright-core`, `fflate`, `earcut`, and `acorn` (dev). Anything else needs the lead's approval. **No CDN at runtime.**
- **Python:** the installed stack (numpy, scipy, pillow, opencv, scikit-image, shapely, pyproj, pyarrow, numba, rasterio, laspy[lazrs]). `pip install` more only when needed, and note it in your docs.
- Record every shipped source, with its licence and attribution, in your Credits section (§13.5).

### 15.10 Return format (your final message is parsed by the workflow)
```json
{"task":"T1","role":"T","status":"done|partial|waiting|blocked","gate":"pass|fail|not-run",
 "summary":"≤ 120 words","next":"exact next step","issuesFixed":[],"newIssues":[],
 "jobs":[],"metrics":{}}
```

---

## Changelog
- 3.0.1 (2026-10-04): §5.2 ownership exception: G writes `tests/vectors/sfpk_py.png` (PLAN Ph0 G0 step 3); `tools/ops/owners.json` encodes it.
- 3.0 (2026-10-04): first frozen v3 contract. The base is C's process with B's robustness layer and A's fidelity pillars, plus every judge must-fix item (§2.3). KSFO apt.dat facts verified by parsing.

