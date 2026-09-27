# SF Flight Sim

A browser flight simulator over the real San Francisco Bay Area. Take off from SFO in a
Cessna 172, a 737-800 or a Hornet in demo-team colours, and fly under the Golden Gate,
over downtown and through Karl the Fog.

*Türkçe: Gerçek San Francisco Körfezi üzerinde tarayıcıda çalışan uçuş simülatörü. SFO'dan
kalkıp Golden Gate'in altından geçebilir, şehir merkezinin üzerinde uçabilirsin. Arayüz Türkçe
ve İngilizce.*

## Run

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # static site in dist/
npm test           # 239 unit tests (vitest)
```

## Controls

| Keys | Action |
|------|--------|
| W/S or ↑/↓ | Pitch (↑/W = nose down) |
| A/D or ←/→ | Roll |
| Q/E | Rudder / nosewheel steering |
| R/F (Shift = full/idle) | Throttle |
| ] / X, [ / Z | Flaps down / up |
| G | Landing gear |
| Space / . | Wheel brakes / parking brake |
| L | Lights |
| PageUp/PageDown | Pitch trim |
| C (Shift+C back) | Camera: chase, cockpit, orbit, tower, fly-by |
| Mouse drag / wheel | Look around / zoom |
| H, M, N | HUD, map, time of day |
| Esc / P | Pause menu |
| Backspace | Restart at the spawn point |

Gamepads (standard mapping) and touch screens are supported. The flight assist (bank/attitude
hold, auto-trim, yaw damper, runway heading hold) is on by default and can be turned off in
the menu.

## What is real

- **Terrain**: AWS Terrain Tiles elevation and bathymetry, in nested 15 m / 30 m / 480 m grids.
  Twin Peaks, Mt Tam, San Bruno Mountain and the 100 m-deep Golden Gate channel are all there.
- **City**: 250,000 building footprints with heights from Overture Maps (all 161k buildings in
  SF), plus land cover and major roads.
- **SFO and OAK**: runways, taxiways and aprons from Overture/OSM, rescaled to FAA lengths,
  with FAA markings, ALSF-2 approach lights, PAPI and ILS data.
- **Landmarks**: Golden Gate Bridge (towers on their real piers, 1280 m main span, flyable
  under the 67 m deck), Bay Bridge (west suspension spans, SAS east span, Bay Lights),
  San Mateo Bridge, Salesforce Tower, Transamerica Pyramid, Coit Tower, Sutro Tower,
  Ferry Building, Alcatraz, Palace of Fine Arts and Oracle Park.
- **Sky**: sun and moon positions for San Francisco in late September, physically based sky,
  Karl the Fog shaped by the real terrain, clouds, and ocean/bay water.
- **Flight model**: 6-DOF rigid body with coefficient build-up aerodynamics, stall, ground
  effect, ISA atmosphere, piston/jet engines with afterburner, and spring-damper landing gear.

## Layout

See [CONTRACTS.md](CONTRACTS.md) for the coordinate frame (x east, y up, z south, origin SFO),
the engine context and every module's interface.

| Path | Contents |
|------|----------|
| `src/core` | context, world queries, settings, adaptive resolution |
| `src/flight` | flight model, aircraft configs, keyboard/gamepad input |
| `src/world/terrain` | terrain data + LOD rendering |
| `src/world/city`, `src/world/landmarks` | buildings, roads, bridges, towers |
| `src/world/airports` | SFO/OAK runways, lights, spawns |
| `src/env` | sky, sun/moon, fog, clouds, water |
| `src/aircraft`, `src/camera` | 3D aircraft, effects, camera modes |
| `src/ui`, `src/audio` | menus, HUD, map, synthesized audio |
| `src/data` | loaders for the data files in `public/data` |
| `tools/` | data pipelines (Python), screenshot, smoke, flight and artifact tools |

Regenerating the data needs Python with `pyarrow shapely pillow numpy`; see
`tools/data/README.md`, `tools/terrain/` and `tools/airport/`.

Data: © OpenStreetMap contributors and Overture Maps Foundation (ODbL / CDLA);
elevation from AWS Terrain Tiles (USGS, NOAA and other public sources).
