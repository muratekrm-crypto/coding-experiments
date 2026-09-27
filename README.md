# coding-experiments

## Tiny Flight — flight simulator

A flight simulator that runs in the browser with no build step. Open
[`flight-simulator/index.html`](flight-simulator/index.html) and fly. The
folder is self-contained and works offline: `three.min.js` (Three.js r150),
`GLTFLoader.js` (with embedded images decoded in memory, so strict hosting
policies cannot block model textures), `sky-fxaa.js` (Preetham sky and FXAA)
and `models.js` (the two real aircraft models, embedded as base64).

### Flight model

Six-degree-of-freedom rigid-body dynamics integrated at 240 Hz:

- Lift from angle of attack with a real stall past the critical angle,
  induced and parasite drag, flap and gear drag, ground effect.
- Standard-atmosphere air density, so engines and wings weaken with altitude.
- Piston / turboprop power and turbofan thrust models with spool-up,
  afterburner on the fighter.
- Control moments with aerodynamic damping, dihedral, weathercock stability
  and adverse yaw, solved with Euler's rotation equations.
- Spring-damper landing gear with tyre friction, nose-wheel steering and
  brakes; airframe probes detect tail strikes and wing strikes.
- Fly-by-wire assist (rate command, attitude hold hands-off, angle-of-attack,
  G and bank protection, automatic rudder coordination). Press **A** to fly
  raw.

### Graphics

HDR rendering pipeline: half-float render targets, bright pass, separable
Gaussian bloom, ACES tone mapping, FXAA; logarithmic depth buffer so an 84 km
terrain renders without z-fighting. Preetham analytic sky with a full day–night cycle,
image-based lighting derived from the sky, exponential haze, stars, and
emissive windows and street lights at night. Procedural PBR materials with
normal maps for grass, asphalt, concrete, rock, roofs, facades, glass towers,
crops and water. Renders at 2K (1440 lines) regardless of window size, with an
adaptive quality scaler that lowers resolution and shadow size if the frame
rate drops.

### World

A city about 17 km across, built from real building types at real sizes, so
aircraft and structures keep true proportions:

| District | Buildings | Real-world size used |
| --- | --- | --- |
| Downtown | Office towers on podiums, older mid-rise blocks, plazas, four supertalls | 22–78 storeys at 4.0 m (95–320 m), 26–56 m wide; supertalls 380–520 m plus spires |
| Inner city | Courtyard blocks of flats with shops on the street, residential towers | 5–10 storeys at 3.1 m (20–37 m), 13–17 m deep |
| Urban ring | Terraced houses with back gardens, walk-up flats | 5.6–7.2 m wide, 10–13 m deep, 2–4 storeys |
| Suburbs | Detached houses with pitched roofs, garages, lawns, driveways | 10–15 × 8–12 m, 1–2 storeys, 6–10 m to the ridge, on 18–24 m lots |
| Industry | Warehouses with loading docks, truck parks | 60–110 × 40–100 m, 11–13 m |

Streets are on a 150 m grid (22 m roadway, 6 m sidewalks), lined with parked
cars (4.4 m) and street trees (8–10 m). Every building's height is a whole
number of storeys plus a parapet, and facades show the matching number of
windows, shopfronts, lobbies and front doors; windows light up individually at
night. For scale: the Titan's 19 m tail is as tall as a six-storey building,
and its 64 m wingspan covers about ten terraced houses.

The airport is at real scale too: a 20 m terminal with a jet bridge at the
parked airliner, a 26 m-door wide-body hangar (the Titan's tail is 19.4 m), a
55 m control tower, apron floodlights and service vehicles. Around the city:
highways with moving traffic, lakes, crop fields, forests and mountains.

### The fleet

Pick your aircraft in the hangar before you fly:

| Aircraft | Class |
| --- | --- |
| AX-3 Kestrel | Aerobatic |
| BX-1 Bushmaster | Bush plane |
| F-7 Falcon | Warbird |
| LT-58 Lancer | Light twin |
| ZG-17 Zephyr | Motor glider |
| CA-1 Skyvan | Twin utility |
| RT-72 Heron | Regional turboprop |
| VJ-200 Comet | Business jet |
| TA-900 Atlas | Airliner |
| TA-747 Titan | Jumbo |
| XF-9 Vector | Delta fighter |

The Kestrel and Skyvan are real 3D aircraft models; the others are built
in-engine with airfoil-lofted wings, painted liveries (registrations, emblems,
exhaust stains) and normal-mapped panel seams, rivets, windows and doors.
Every aircraft carries navigation lights, a rotating beacon and wingtip
strobes. If a real model cannot be decoded by the browser, an in-engine
stand-in of the same span is used so no aircraft is ever missing.

Each aircraft can be tuned in the workshop — **internal changes only**, the
airframe stays stock: engine, aero clean-up, throttle response, control power,
brakes, lightweight build, flight computer and high-altitude engine. Tuning
levels are saved in your browser.

Model credits: *Aerobatic Plane* from
[Babylon.js Assets](https://github.com/BabylonJS/Assets) (CC BY 4.0);
*Cesium Air* from [CesiumGS/cesium](https://github.com/CesiumGS/cesium)
sample data (Apache-2.0).

### Controls

| Key | Action |
| --- | --- |
| ↑ / ↓ | Elevator — pitch up / down |
| ← / → | Ailerons — ← banks right, → banks left (intentionally swapped) |
| Space | Hold to open the throttle (eases back off when released) |
| Shift | Wheel brakes on the ground, spoilers in the air |
| F | Flaps up / half / full |
| G | Landing gear up / down |
| A | Flight assist on / off |
| T / Y | Time of day forward / back |
| C | Camera: chase / cockpit |
| R | Back to the runway |
| Esc | Return to the hangar |
| P / M / I / H | Pause · sound · invert pitch · help card |

Hangar: ← / → picks the aircraft, 1–8 upgrades a stat (Shift+1–8 downgrades),
Enter flies.

### How to fly

Full throttle, hold **↑** at the rotation speed shown in the hangar, and ease
off once airborne. Raise the gear. Keep the airspeed above the stall speed —
the wing really does stop lifting past its critical angle. Land with flaps,
gear down, wings level, under about 3 m/s of sink.
