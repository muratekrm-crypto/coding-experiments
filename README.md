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

- A 15 km metropolis of about 50,000 GPU-instanced buildings in districts:
  a downtown core with tiered supertall towers and spires (up to 600 m),
  mid-rise blocks, suburbs, parks; ragged city edge, lake, crop fields,
  forests and terrain mountains.
- Buildings, streets and aircraft share one real-world scale: a 70 m jumbo is
  about the length of a mid-rise block face.
- Airport with a marked runway, taxiways, apron and parked aircraft, ring road
  with moving traffic.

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
