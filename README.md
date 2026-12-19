# coding-experiments

## Tiny Flight — flight simulator

A browser flight simulator built on three.js (r186). Open
[`flight-simulator/index.html`](flight-simulator/index.html) and fly. It needs no
server and no network: the whole engine is one bundled script,
`flight-simulator/dist/tiny-flight.js`. `npm run build` also writes a
single-file `dist/tiny-flight.html`.

### Controls

| Key | Action |
| --- | --- |
| <kbd>↑</kbd> / <kbd>↓</kbd> | Pitch: nose up / nose down (<kbd>I</kbd> inverts) |
| <kbd>←</kbd> | Bank and steer **right** (swapped on purpose) |
| <kbd>→</kbd> | Bank and steer **left** |
| <kbd>Space</kbd> | Throttle up (accelerate). The lever stays where you leave it. |
| <kbd>Shift</kbd> | Throttle down. Brakes on the ground; speed brakes in the air at idle. |
| <kbd>F</kbd> / <kbd>G</kbd> | Flaps (up, half, full) / landing gear |
| <kbd>A</kbd> | Flight assist on/off |
| <kbd>C</kbd>, mouse | Camera: chase, cockpit, orbit, fly-by. Drag to look, wheel to zoom. |
| <kbd>T</kbd> / <kbd>Y</kbd>, <kbd>W</kbd> | Time of day ±1 h; cycle the weather |
| <kbd>P</kbd>, <kbd>M</kbd>, <kbd>V</kbd>, <kbd>H</kbd> | Pause, mute, hide HUD, help |
| <kbd>R</kbd> / <kbd>Esc</kbd> | Restart / back to the hangar |

The flight assist gives you:

- rate command in roll, with wings levelling themselves when you let go;
- load-factor command in pitch, where neutral stick holds the flight path;
- automatic turn coordination;
- stall and g protection.

Press <kbd>A</kbd> to fly with direct control surfaces.

### Hangar and workshop

Pick an aircraft, a start position and the conditions, then fly:

- **Start position:** runway 09 threshold, 3 km final, 1500 m cruise, or over the city.
- **Conditions:** time of day and weather (clear to overcast).

The workshop tunes each aircraft **internally only**; the airframe never
changes. There are eight upgrades with five levels each:

- engine
- throttle response
- drag reduction
- weight saving
- control actuators
- stability augmentation
- brakes and spoilers
- structural reinforcement

The hangar recomputes top speed, stall speed, climb rate, thrust-to-weight,
roll rate and g limit live. Upgrades are saved in `localStorage` when it is
available.

### Fleet (true dimensions)

| Aircraft | Class | Length | Span | Engines |
| --- | --- | --- | --- | --- |
| Kestrel 330 | Extra 330LX aerobatic | 7.1 m | 7.5 m | 315 hp piston |
| Skylark 172 | Cessna 172 trainer | 8.3 m | 11.0 m | 180 hp piston |
| Bushmaster | DHC-2 Beaver bush plane | 9.2 m | 14.6 m | 450 hp radial |
| Falcon P-51 | P-51D warbird | 9.8 m | 11.3 m | 1490 hp V-12 |
| Lancer Twin | Beechcraft Baron | 9.1 m | 11.5 m | 2 × 300 hp |
| Zephyr 18 | 18 m sailplane with electric sustainer | 6.8 m | 18.0 m | 22 kW FES |
| Heron 72 | ATR 72-600 regional turboprop | 27.2 m | 27.1 m | 2 × 2750 shp, 6-blade |
| Comet 650 | Gulfstream G650 business jet | 30.4 m | 30.4 m | 2 × 75 kN |
| Atlas A3 | Airbus A320neo | 37.6 m | 35.8 m | 2 × 120 kN |
| Titan 744 | Boeing 747-400 | 70.7 m | 64.4 m | 4 × 252 kN |
| Vector Delta | Eurofighter Typhoon | 16.0 m | 11.0 m | 2 × 90 kN with reheat |

Every aircraft is generated from its specification:

- The fuselage is lofted from super-elliptic sections, including the 747
  upper-deck hump and radial or pointed noses.
- Wings, tails and propeller blades are lofted from NACA sections, with
  sweep, dihedral, twist, kinks and winglets.
- Ailerons, flaps, elevators and rudders are cut along real hinge lines and
  move with the controls.
- Engines are lathed turbofan nacelles with spinning fans, or turboprop and
  piston propellers that blur into discs at speed.
- Retractable gear has tyres, oleos and bogies.
- Canopies are glass with a pilot inside.
- Navigation, beacon and strobe lights are fitted.
- Liveries are painted per side, so registrations and titles read correctly
  from both sides. A matching roughness map makes the windows glossy.

### Flight model

A six-degree-of-freedom model integrated at 300 Hz:

- **Lift:** from angle of attack, with a stall break and wing drop.
- **Drag:** parasite, induced (aspect ratio and Oswald factor), flaps, gear,
  speed brakes, sideslip and transonic drag.
- **Atmosphere:** air density falls with altitude.
- **Engines:** propeller power with a static-thrust limit; jet thrust with
  density and Mach lapse, spool-up time and afterburner.
- **Moments:** built from control power, static stability and damping.
  Roll rate grows with airspeed, turns come from banking the lift vector,
  the aircraft weathervanes into the relative wind, dihedral effect and
  adverse yaw are included, and elevator authority is checked against
  rotation at Vr.
- **Undercarriage:** spring-damper gear with tyre friction, brakes (softer
  on tail-draggers), and nosewheel or tailwheel steering.
- **Damage and crashes:**
  - Hard touchdowns collapse the gear.
  - Nose, wingtip, nacelle and propeller strikes are crashes; tail strikes
    and gear-up belly landings scrape instead.
  - Overspeed beyond Vne and over-g cause structural failure.
  - Flying into buildings, or ditching in water, ends the flight.

### World

- **Terrain:** a 124 km terrain with a 27 km valley ringed by 4 km mountains,
  with conifer forests, rock and snow. Terrain tiles load at distance-based
  detail with crack-free skirts.
- **Land-use map:** a painted 4096² map of fields, woods, meadows, villages,
  lakes, the river and roads. The ground shader colours the land from it at
  any altitude and adds detail textures up close (crop rows, grass,
  ploughed soil, forest canopy), so the view never breaks into mismatched
  resolutions when climbing.
- **Vegetation:** forests are streamed tile by tile from the same map, with
  near and far tree models.
- **City:** a real-scale city about 18 km across (around 270 km², the 100×
  enlargement that was asked for).
  - Supertall landmarks of 380–520 m, and office towers of 95–320 m built
    from true 4 m storeys.
  - Courtyard blocks of flats and terraced streets.
  - Suburbs of 10–15 m detached houses on 18–24 m lots.
  - Industry and parks.
  - Parked cars, street trees and GPU-animated traffic.
  - Street lamps light the roads at night, and windows light up.
- **Airport:** a 3200 × 45 m runway with ICAO markings, drawn procedurally so
  they are sharp at any distance.
  - Taxiways with hold-short lines.
  - An apron with stands and jet bridges.
  - Terminal, control tower, hangars and fuel farm.
  - Parked airliners.
  - Full runway, taxiway and approach lighting, including sequenced flashers
    and working PAPI lights.
- **Countryside and water:** villages, farmsteads, lakes and a river that
  reflect the sky.

### Rendering

- **Output:** HDR rendering at 2K (1440 lines). The resolution scales down
  automatically if the GPU cannot keep up. MSAA, bloom and ACES filmic tone
  mapping.
- **Sky:** a Preetham sky and a physically based sun, with a moon, stars and
  eye adaptation from noon to dusk.
- **Aerial perspective:** height fog, tinted towards the sun, applied to
  every material.
- **Shadows:** three-cascade shadow maps.
- **Clouds:** volumetric cumulus ray-marched through baked 3D Perlin-Worley
  noise, lit with Beer-Lambert shadowing, a powder term and silver linings.
  The clouds cast shadows on the ground.
- **Lighting:** image-based lighting from the sky. This fixes the CSM add-on
  silently disabling it in this three.js version.

### Development

```sh
cd flight-simulator
npm install
npm run build        # dist/tiny-flight.js (+ single-file dist/tiny-flight.html)
```

The source lives in `flight-simulator/src/`:

- `core/`: renderer and material registry.
- `render/`: sky, clouds, textures and lights.
- `world/`: terrain, land use, city, airport, roads and water.
- `aircraft/`: geometry, liveries, fleet and assembly.
- `sim/`: flight model and upgrades.
- `ui/`: HUD, hangar, camera, input and audio.
