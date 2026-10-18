# SF Flight Sim

A browser flight simulator over the real San Francisco Bay Area. Take off from SFO in a
Cessna 172, a 737-800 or an F/A-18 Hornet, fly under the Golden Gate, over downtown and above
Karl the Fog, or land at SFO at night on the ILS.

*Türkçe: Gerçek San Francisco Körfezi üzerinde tarayıcıda çalışan bir uçuş simülatörü. SFO'dan
kalkıp Golden Gate'in altından geçebilir, şehir merkezinin üzerinde ve Karl sisinin üstünde uçabilir
ya da gece ILS ile SFO'ya inebilirsin. Arayüz Türkçe ve İngilizce.*

| | |
|---|---|
| ![Downtown San Francisco, Salesforce Tower and Oracle Park](docs/screenshots/downtown.jpg) | ![F/A-18 Hornet under the Golden Gate](docs/screenshots/golden-gate-under.jpg) |
| ![Golden Gate towers above Karl the Fog](docs/screenshots/golden-gate.jpg) | ![Sunset over the fog bank](docs/screenshots/sunset-fog-hornet.jpg) |
| ![Night ILS approach to SFO 28R](docs/screenshots/night-ils-28r.jpg) | ![Lined up on SFO 28R](docs/screenshots/sfo-28r.jpg) |
| ![Cessna cockpit over the city](docs/screenshots/cockpit.jpg) | ![Start menu](docs/screenshots/menu.jpg) |

## Run

```bash
npm install
npm run dev              # http://127.0.0.1:5173  (HMR off by default; HMR=1 npm run dev to enable)
npm run build            # static site in dist/
npm test                 # unit tests (Vitest)
npm run build:artifact && node tools/artifact.mjs <outDir>   # claude.ai artifact package
```

Requires a WebGL2 browser with `DecompressionStream` (Chrome/Edge 80+, Firefox 113+, Safari 16.4+).
Every shader stays within 16 texture samplers per stage, so it runs on ordinary laptop and phone GPUs.

## Controls

| Keys | Action |
|------|--------|
| W/S or ↑/↓ | Nose down / up |
| A/D or ←/→ | Roll left / right |
| Q/E | Rudder and nosewheel steering |
| R/F (hold) · Shift+R / Shift+F | Throttle up / down · full / idle (afterburner on the Hornet) |
| ] or X / [ or Z | Flaps down / up one notch |
| G | Landing gear |
| B | Speedbrake (jets) |
| Space (hold) / . | Wheel brakes / parking brake |
| L | Lights |
| PageUp / PageDown | Pitch trim nose down / up |
| C / Shift+C | Next / previous camera: chase, cockpit, orbit, tower, fly-by |
| V | Instant replay of the last 30 s |
| Mouse drag · wheel · double-click | Look around · zoom · recentre |
| H · M (Shift+M hides) · + / − | HUD · map small / large · map zoom |
| I · N | Controls help · cycle time of day |
| Esc / P | Pause menu |
| Backspace | Restart at the spawn point |

Gamepads (standard mapping) and touch screens are supported. The flight assist is on by default and
can be switched off in the menu: bank and attitude hold, auto-trim, yaw damper, runway heading hold,
AoA protection and a landing-flare assist that only engages on a real landing (gear down, lined up with
a runway, close to the ground) and always gives way to the pilot.

**First flight:** press **FLY / UÇUŞA BAŞLA**, hold **R** until full throttle, and at 55 kt gently hold
**S** to raise the nose. Missions (Görevler): fly under the Golden Gate, around Alcatraz, under the Bay
Bridge, a downtown slalom and a scored landing on SFO 28L.

## What is real

- **Terrain:** AWS Terrain Tiles elevation and bathymetry in nested 10 m / 30 m / 240 m grids with a
  crack-free level-of-detail mesh: Twin Peaks, Mt Tamalpais, San Bruno Mountain, Mt Diablo, the
  100 m-deep Golden Gate channel and the Farallones. A Sentinel-2 composite colours the land out to ±123 km.
- **Imagery:** a cloud-free Sentinel-2 mosaic of eleven dates (Aug–Oct 2025) with boats, wakes and sun
  glint removed from the water; ESA WorldCover land cover for trees, grass, scrub and shorelines.
- **City:** 258,940 Overture Maps building footprints with heights and roof colours from the imagery
  (every building in San Francisco, sampled houses in the suburbs), roads with lanes and one-way data,
  viaducts and street lights, lit windows at night and streamed trees.
- **Airports:** SFO and OAK runways, taxiways and aprons from Overture/OSM with FAA thresholds, markings and
  signs, approach lights with the sequenced "rabbit", PAPI, ILS frequencies (28R I-GWQ 111.70,
  28L I-SFO 109.55), the control tower, terminals and parked airliners.
- **Landmarks:** Golden Gate Bridge (towers on their real piers, 1280 m main span, flyable under the
  67 m deck and between the tower legs), Bay Bridge with the Bay Lights and the Yerba Buena tunnel,
  San Mateo, Richmond–San Rafael and Dumbarton bridges, Salesforce Tower, Transamerica Pyramid,
  Coit Tower, Sutro Tower, the Mount Davidson cross, City Hall, Ferry Building, Palace of Fine Arts,
  Alcatraz, Oracle Park, Chase Center, Fort Point and the Port of Oakland cranes.
- **Sky:** sun and moon positions for San Francisco on 2026-09-27 (sunrise 07:03, sunset 18:59, moon
  just past full), physically based sky, Karl the Fog shaped by the real terrain (coast only, through the
  Gate, or a blanket with the towers poking through), clouds to the horizon, Bay and Pacific water.
- **Life:** AI arrivals and departures at SFO and OAK flown by fictional airlines (Golden Gate Airways,
  Sierra Air, Cascadia Air…), ferries on their real routes, sailboats, container ships, GPU-animated road
  traffic and gulls. AI airliners keep clear of the player's runway and flight path.
- **Flight model:** 6-DOF rigid body with coefficient build-up aerodynamics, stall, ground effect,
  ISA atmosphere, piston and jet engines with spool-up and afterburner, transonic drag rise,
  spring-damper landing gear with nosewheel steering, and crash detection against terrain, water,
  buildings and landmarks.
- **Aircraft and cameras:** detailed exterior models and 3D cockpits with working instruments for all
  three aircraft; chase, cockpit, orbit, tower (from real tower cabs and vista points) and fly-by cameras,
  plus a directed instant replay.
- **Sound:** fully synthesized engines, wind, gear and tyres, GPWS callouts and ATC chatter.

## Layout

[CONTRACTS.md](CONTRACTS.md) defines the coordinate frame (x east, y up, z south, origin SFO), the
shared engine context, every module's interface and the requirements learned in QA.

| Path | Contents |
|------|----------|
| `src/core` | context, geo frame, world queries, data loading, depth bias, adaptive resolution |
| `src/flight` | flight model, aircraft configs, control laws, keyboard/gamepad/touch input |
| `src/world/terrain` | elevation data + LOD terrain shaded with satellite imagery |
| `src/world/city`, `src/world/landmarks` | buildings, roads, lights, trees; bridges and towers |
| `src/world/airports` | SFO/OAK geometry, markings, signs, lights, spawns, runway data |
| `src/env` | sky, sun/moon, Karl the Fog, clouds, water |
| `src/ambient` | AI aircraft, boats, road traffic, gulls |
| `src/aircraft`, `src/camera` | 3D aircraft, cockpits, effects, cameras, replay |
| `src/ui`, `src/audio` | menus, HUD, map, missions, touch controls; synthesized audio |
| `src/data` | loaders for the files in `public/data` |
| `sandbox/` | per-subsystem test pages with camera presets |
| `tools/` | Python data pipelines and integration tools (see [tools/README.md](tools/README.md)) |

Regenerating the data needs Python with `pyarrow shapely pillow numpy rasterio`; see
`tools/data/README.md`, `tools/terrain/` and `tools/airport/`.

## How it was built

Version 3 was rebuilt from scratch by parallel Claude agents, one per subsystem, each followed by an
independent QA agent that tested it in the real app (unit tests, headless screenshots, flight probes)
and fix rounds until it passed. The integration checks in `tools/` run on every build: 781 unit tests,
eight smoke scenarios, the player flow, take-offs, ILS landings and collision cases, a memory soak test
and the GPU sampler budget.

## Credits

© OpenStreetMap contributors and Overture Maps Foundation (ODbL / CDLA) · ESA WorldCover 2021
(CC-BY 4.0) · Contains modified Copernicus Sentinel data 2025 · Elevation: AWS Terrain Tiles
(USGS, NOAA and other public sources) · FAA CIFP/NASR for runway and ILS data.
Aircraft liveries and airline names are fictional.
