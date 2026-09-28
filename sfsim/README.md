# San Francisco Flight

A browser flight simulator of the San Francisco Bay Area, built to look and feel like Microsoft Flight
Simulator: photoreal ground imagery, a LiDAR-accurate 3D city, hand-built landmarks, a physically based
sky with volumetric clouds and the marine layer, a real FFT ocean, detailed FlightGear aircraft with live
cockpits, and **JSBSim** flight physics compiled to WebAssembly. Every flight starts at SFO by default.

Three.js (WebGL2) · JSBSim (WebAssembly) · no server needed, just static files.

## Run it

```bash
npm install
npm run dev          # http://127.0.0.1:5173/  (unbundled ES modules)
npm run build        # dist/ (bundled app.js, packed data, artifact.html)
npm run preview      # serve dist/
```

Useful URL parameters (development and screenshots): `autostart=1`, `aircraft=c172p|a320|f16`,
`spawn=sfo-01r|sfo-28r|sfo-28l-final|goldengate|downtown|alcatraz`, `time=17.5`,
`weather=clear|fewClouds|scattered|overcast|karlFog`, `camera=cockpit|chase|orbit|flyby|tower|free`,
`quality=low|medium|high|ultra`, `pos=x,y,z&look=x,y,z` (free camera), `only=terrain,water,…` (load a
subset of world modules), `test=1` (deterministic test mode).

## What's inside

| Area | Highlights |
|---|---|
| Flight physics | JSBSim 1.3 compiled to WebAssembly, 120 Hz; C172P and F-16 flight models from JSBSim, the A320 from FlightGear's A320-family with its fly-by-wire; per-wheel ground contact on runways, bridge decks and water; wind and Dryden turbulence; crash detection; keyboard assists and a basic autopilot |
| Aircraft | Cessna 172P, Airbus A320 (Delta) and F-16 converted from FlightGear models with their animations, PBR materials, lights and live 3D cockpits (analog C172 panel; A320 PFD/ND/ECAM; F-16 HUD/MFD) |
| Ground | Streaming CDLOD terrain over a 131 km quadtree; imagery to 0.5 m over SF/SFO/Golden Gate (Sentinel-2 + Satellogic + LiDAR-guided sharpening), 3DEP + NOAA topobathy heights to 4 m |
| Water | GPU FFT ocean with Bay/Pacific wave spectra, sky reflection and sun glitter, bathymetry colour, surf lines, planar reflections on ultra |
| City | ~490k buildings from Overture Maps with LiDAR heights and roof shapes (level-split towers), ~1M LiDAR trees, facade shaders, orthophoto roofs, night windows and 180k street lights |
| Landmarks | Golden Gate Bridge, Bay Bridge (both spans, Bay Lights), Salesforce, Transamerica, Coit, Sutro Tower, Ferry Building, City Hall, Palace of Fine Arts, Alcatraz, Oracle Park, San Mateo Bridge… |
| SFO | FAA runway markings, all apt.dat taxi lines, 6.5k lights incl. approach lights on their Bay piers and angle-correct PAPIs, signs, the 2016 tower, jet bridges, parked airliners |
| Sky & light | Hillaire atmosphere, sun/moon/stars for the real date, cascaded shadows, aerial perspective, GTAO, bloom, auto exposure, ACES |
| Weather | Volumetric cumulus/stratocumulus, cirrus, cloud shadows, and Karl the Fog pouring through the Golden Gate |
| Living world | Road traffic, AI airliners on SFO approaches, ferries, ships and sailboats |
| UI & sound | English/Turkish menus, HUD, six cameras, FlightGear sound sets, touch controls for phones |

## Controls

| Action | Keys |
|---|---|
| Pitch / roll | Arrow keys (or numpad 8/2/4/6) |
| Rudder | Z / X (numpad 0 / Enter) |
| Throttle | Page Up / Page Down or = / − (hold); Shift for full / idle |
| Flaps | [ / ] |
| Gear | G |
| Brakes / parking brake | B or . (hold) / Shift+B |
| Speed brake | / |
| Trim | Home / End |
| Engine start/stop, lights, autopilot | E, L, A |
| Reset | R (after a crash) / Shift+R |
| Views | 1–6 (cockpit, chase, orbit, flyby, tower, free), V to cycle; mouse drag to look, wheel to zoom |
| Pause / menu, HUD, help, mute | P / Esc, Tab, H, M |
| Time of day | O / Shift+O (±30 min) |

Gamepads (standard mapping) and touch screens are supported.

## Project layout

See `ARCHITECTURE.md` for the module contracts. Each module was built by a dedicated agent; their notes
(design, data formats, how to regenerate data, known issues) are in `docs/agents/<ID>.md`:
A1 ground data, A2 city data, P physics, M aircraft models, R sky/lighting/post, T terrain/water,
H UI/cameras/audio, C clouds, D city rendering, E landmarks, F SFO airport, I traffic.

Data pipelines live in `tools/A1/` and `tools/A2/`; the JSBSim WebAssembly build in `tools/P/`; the
FlightGear model converter in `tools/M/`.

## Credits

See `CREDITS.md` and the in-app credits. In short: three.js (MIT); JSBSim (LGPL-2.1); FlightGear
aircraft, sounds, AI models and the X-Plane Scenery Gateway airport data (GPL-2.0); Copernicus
Sentinel-2 (ESA); Satellogic EarthView (CC BY 4.0); USGS 3DEP and NOAA (public domain); ESA
WorldCover (CC BY 4.0); Overture Maps Foundation / OpenStreetMap contributors (ODbL) and other Overture
sources (CDLA-Permissive-2.0); d3-celestial star data (BSD-3-Clause).

Because it includes GPL-2.0 FlightGear assets, the distributed bundle as a whole is GPL-2.0-compatible.
