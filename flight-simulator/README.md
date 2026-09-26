# coding-experiments

## Tiny Flight — flight simulator

A flight simulator that runs in the browser with no build step. Open
[`flight-simulator/index.html`](flight-simulator/index.html) and fly. The
folder is self-contained and works offline: `three.min.js` (Three.js r150),
`GLTFLoader.js`, `sky-fxaa.js` (Preetham sky + FXAA from the three.js
examples), and `models.js` (the real aircraft models, embedded as base64).

### Flight dynamics

A six-degree-of-freedom rigid-body model, integrated at 240 Hz:

- Lift and drag from angle of attack with a proper stall curve, induced drag
  from aspect ratio and Oswald efficiency, flap and gear drag, and an ISA
  atmosphere (air density falls with altitude, so true and indicated airspeed
  separate and engines lose power up high).
- Piston/turboprop engines modelled as power (thrust falls with speed), jets as
  thrust with altitude lapse; the fighter has an afterburner.
- Control-surface moments with pitch/roll/yaw damping, dihedral, weathercock
  stability and adverse yaw; Euler equations with real inertia coupling.
- Spring–damper landing gear at three contact points, tyre friction with
  brakes, nose-wheel steering, and airframe contact probes — rotation, the
  taildragger stance, touchdown and hard landings all emerge from the physics.
- A fly-by-wire flight computer (**A** toggles it): the stick commands pitch and
  roll *rates*, gains schedule with dynamic pressure, hands-off holds attitude
  and levels the wings, with angle-of-attack, G and bank protection and
  automatic rudder coordination. Off, you fly raw surfaces.

### Graphics

Physically-based atmosphere (Preetham daylight scattering model) with a live
sun and time of day — dawn, sunset and night, with lit windows and street
lights after dark, stars, and sky-driven image-based lighting. HDR rendering
with bloom, ACES tone mapping and FXAA; 4K shadow maps that follow the
aircraft; PBR materials with generated normal maps for grass, asphalt,
concrete, rock, facades (recessed windows with night emissive) and animated
water. Renders at 2K (1440 lines) regardless of window size.

### The world

An 84 km terrain with a mountain ring and a 44 km flat basin. A 3 km runway
with real markings, parallel taxiway, apron, terminal, tower, hangars and
airfield lighting (edge lights, approach lights, PAPI). A **14 km metropolis**
of ~19,000 real-scale buildings rendered with GPU instancing — a high-rise
core with tiered glass towers and 400–520 m landmark spires, midtown,
low-rise districts, parks, industry, a ragged natural outline, a suburb belt
of 9,000 houses, street lights, a ring road and radial highways with 700
moving cars. Countryside with 700 crop fields, 14,000 trees in groves, farms
with silos, twelve villages, three lakes and a river.

### The fleet

| Aircraft | Class | Mass | Power |
| --- | --- | --- | --- |
| AX-3 Kestrel | Aerobatic (real model) | 0.95 t | 230 kW |
| BX-1 Bushmaster | Bush plane, taildragger | 1.15 t | 225 kW |
| F-7 Falcon | Warbird | 3.6 t | 1,100 kW |
| LT-58 Lancer | Light twin | 2.5 t | 2×220 kW |
| ZG-17 Zephyr | Motor glider | 0.62 t | 38 kW |
| CA-1 Skyvan | Twin utility (real model) | 5.6 t | 2×460 kW |
| RT-72 Heron | Regional turboprop | 22 t | 2×1,850 kW |
| VJ-200 Comet | Business jet | 9.7 t | 2×15.6 kN |
| TA-900 Atlas | Airliner | 70 t | 2×120 kN |
| TA-747 Titan | Jumbo | 340 t | 4×260 kN |
| XF-9 Vector | Delta fighter | 11 t | 68 kN + afterburner |

Each aircraft has eight internal tuning categories in the workshop — engine,
aero clean-up, throttle response, control power, brakes, lightweight,
flight computer, high-altitude — five levels each, saved in your browser.
The airframe stays stock.

Model credits: *Aerobatic Plane* from
[Babylon.js Assets](https://github.com/BabylonJS/Assets) (CC BY 4.0);
*Cesium Air* from [CesiumGS/cesium](https://github.com/CesiumGS/cesium)
sample data (Apache-2.0).

### Controls

| Key | Action |
| --- | --- |
| ↑ / ↓ | Elevator — pitch up / down |
| ← / → | Ailerons — ← banks right, → banks left (intentionally swapped) |
| Space | Hold to open the throttle |
| Shift | Wheel brakes on the ground, spoilers in the air |
| F | Flaps up / half / full |
| G | Landing gear up / down |
| A | Flight assist on / off |
| T / Y | Time of day forward / back |
| C | Camera: chase / cockpit |
| R | Back to the runway |
| Esc | Return to the hangar |
| P / M / I / H | Pause · sound · invert pitch · help |

Hangar: ← / → picks the aircraft, 1–8 upgrades a category (Shift+1–8
downgrades), T/Y sets the time of day, Enter flies.

### How to fly

Full throttle, hold **↑** at the rotation speed shown in the hangar, ease off
once airborne and raise the gear. The wing really does stop lifting past its
critical angle, so watch the airspeed. Land with flaps and gear down, wings
level, under about 3 m/s of sink, then brake.
