# SF Flight Sim

A browser flight simulator over the real San Francisco Bay Area. Take off from SFO in a
Cessna 172, a 737-800 or an F/A-18 Hornet, fly under the Golden Gate, over downtown and above
Karl the Fog, or land at SFO at night on the ILS.

*Türkçe: Gerçek San Francisco Körfezi üzerinde tarayıcıda çalışan bir uçuş simülatörü. SFO'dan
kalkıp Golden Gate'in altından geçebilir, şehir merkezinin üzerinde uçabilir ya da gece ILS ile
SFO'ya inebilirsin. Arayüz Türkçe ve İngilizce.*

| | |
|---|---|
| ![Downtown San Francisco](docs/screenshots/downtown.jpg) | ![Golden Gate above the fog bank](docs/screenshots/golden-gate.jpg) |
| ![Night ILS approach to SFO 28R](docs/screenshots/night-ils-28r.jpg) | ![Lined up on SFO 28R](docs/screenshots/sfo-28r.jpg) |
| ![Cessna cockpit](docs/screenshots/cockpit.jpg) | ![Start menu](docs/screenshots/menu.jpg) |

## Run

```bash
npm install
npm run dev              # http://127.0.0.1:5173  (HMR off by default; HMR=1 npm run dev to enable)
npm run build            # static site in dist/
npm test                 # unit tests (Vitest)
npm run build:artifact && node tools/artifact.mjs <outDir>   # claude.ai artifact package
```

Requires a WebGL2 browser with `DecompressionStream` (Chrome/Edge 80+, Firefox 113+, Safari 16.4+).

## Controls

| Keys | Action |
|------|--------|
| W/S or ↑/↓ | Pitch (W/↑ = nose down) |
| A/D or ←/→ | Roll |
| Q/E | Rudder / nosewheel steering |
| R/F (hold) · Shift+R / Shift+F | Throttle up/down · full / idle (afterburner on the Hornet) |
| ] or X / [ or Z | Flaps down / up |
| G | Landing gear |
| B | Speedbrake (jets) |
| Space / . | Wheel brakes / parking brake |
| L | Lights |
| PageUp / PageDown | Pitch trim |
| C / Shift+C | Next / previous camera: chase, cockpit, orbit, tower, fly-by |
| V | Instant replay of the last 30 s |
| Mouse drag · wheel · double-click | Look around · zoom · recentre |
| H · M · I · N | HUD · map · controls help · time of day |
| Esc / P | Pause menu |
| Backspace | Restart at the spawn point |

Gamepads (standard mapping) and touch screens are supported. The flight assist (bank and attitude
hold, auto-trim, yaw damper, runway heading hold) is on by default and can be switched off in the menu.

**First flight:** press **FLY / UÇUŞA BAŞLA**, hold **R** until full throttle, and at 55 kt gently hold
**S** to raise the nose. Missions (Görevler): fly under the Golden Gate, around Alcatraz, under the Bay
Bridge, a downtown slalom and a scored landing on SFO 28L.

## What is real

- **Terrain:** AWS Terrain Tiles elevation and bathymetry in nested 7.5 m / 30 m / 240 m grids out to
  ±120 km: Twin Peaks, Mt Tamalpais, San Bruno Mountain, the 100 m-deep Golden Gate channel.
- **Imagery:** a cloud-free Sentinel-2 mosaic of nine dates (Aug–Oct 2025), 10 m over San Francisco
  and SFO, 20 m over the whole Bay; ESA WorldCover 10 m land cover for trees and grass.
- **City:** 262,000 Overture Maps building footprints with heights and roof colours sampled from the
  imagery (all 161k buildings in SF), roads with one-way data, 131k street lamps, streamed trees.
- **Airports:** SFO and OAK runways, taxiways and aprons from Overture/OSM with FAA CIFP thresholds;
  FAA markings, ALSF-2 approach lights with the sequenced "rabbit" on the real Bay piers, PAPI,
  ILS frequencies (28R I-GWQ 111.70, 28L I-SFO 109.55), the control tower and terminals.
- **Landmarks:** Golden Gate Bridge (towers on their real piers, flyable under the 67 m deck and
  through the tower portals), Bay Bridge with the Bay Lights, San Mateo, Richmond and Dumbarton
  bridges, Salesforce Tower, Transamerica Pyramid, Coit Tower, Sutro Tower, City Hall, Ferry Building,
  Alcatraz, Oracle Park, Chase Center, the Port of Oakland cranes.
- **Sky:** sun and moon positions for San Francisco on 2026-09-27 (sunrise 07:03, sunset 18:59, full
  Harvest Moon), physically based sky, Karl the Fog shaped by the real terrain, clouds, Bay and Pacific water.
- **Life:** AI arrivals and departures at SFO and OAK (fictional airlines), ferries on their real
  routes, sailboats, container ships, GPU-animated road traffic, gulls.
- **Flight model:** 6-DOF rigid body with coefficient build-up aerodynamics, stall, ground effect,
  ISA atmosphere, piston and jet engines with afterburner, spring-damper landing gear and crash detection.
- **Sound:** fully synthesized engines, wind, gear and tyres, GPWS callouts and ATC chatter.

## Layout

[CONTRACTS.md](CONTRACTS.md) defines the coordinate frame (x east, y up, z south, origin SFO), the
shared engine context and every module's interface.

| Path | Contents |
|------|----------|
| `src/core` | context, geo frame, world queries, data loading, depth bias, adaptive resolution |
| `src/flight` | flight model, aircraft configs, keyboard/gamepad/touch input |
| `src/world/terrain` | elevation data + LOD terrain shaded with satellite imagery |
| `src/world/city`, `src/world/landmarks` | buildings, roads, lights, trees; bridges and towers |
| `src/world/airports` | SFO/OAK geometry, markings, lights, spawns, runway data |
| `src/env` | sky, sun/moon, fog, clouds, water |
| `src/ambient` | AI aircraft, boats, road traffic, birds |
| `src/aircraft`, `src/camera` | 3D aircraft, effects, cockpits, cameras, replay |
| `src/ui`, `src/audio` | menus, HUD, map, missions, touch controls; synthesized audio |
| `src/data` | loaders for the files in `public/data` |
| `tools/` | Python data pipelines and integration tools (screenshots, smoke, e2e, flight tests, capture) |

Regenerating the data needs Python with `pyarrow shapely pillow numpy rasterio`; see
`tools/data/README.md`, `tools/terrain/` and `tools/airport/`.

## Credits

© OpenStreetMap contributors and Overture Maps Foundation (ODbL / CDLA) · ESA WorldCover 2021
(CC-BY 4.0) · Contains modified Copernicus Sentinel data 2025 · Elevation: AWS Terrain Tiles
(USGS, NOAA and other public sources) · FAA CIFP/NASR for runway and ILS data.
Aircraft liveries and airline names are fictional.
