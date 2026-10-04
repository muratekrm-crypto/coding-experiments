# Piston Cup physics (src/physics/)

This is a hand-written vehicle simulation for a Cup-style stock car on the 2.0-mile, 14°-banked LAIS oval. It runs as a
6-DOF rigid body with four raycast suspensions, transient Magic-Formula tyres with combined slip, an engine with clutch,
4-speed gearbox and LSD, aero with drafting, Forza-style driver aids, and SAFER-wall plus car-car collisions.
It doesn't use three.js and its hot paths don't allocate. Run the tests with `node tests/run.mjs physics` (20 tests, about 15 s).

| file | contents |
|---|---|
| `spec.js` | `buildSpec(perf, archetype)` (every tunable in SI units, plus `rating`), `estimate(spec)` / `Estimator` (analytic limits for the AI and the UI) |
| `Vehicle.js` | the car: rigid body, suspension, tyres, driveline solver, aero, aids, gearbox, outputs |
| `PhysicsWorld.js` | fixed-step accumulator, drafting, wall and car-car contacts |
| `Tire.js` | Magic Formula, load sensitivity, temperature and wear curves |
| `Powertrain.js` | engine torque table (with tapered spacer), friction, shift-point maths |
| `InputShaper.js` | keyboard / gamepad / wheel shaping, auto reverse |
| `math.js` | quaternion↔basis helpers, clamp/smoothstep |

## API (as implemented)
The API follows docs/ARCHITECTURE.md. Additions:
* `Vehicle`: `input.reverse` (set by InputShaper), `options = {tireWearScale, fuelScale, damageScale}` (0 = off, 1 = normal),
  `pitService({fuel:true|kg, tires:true, repair:0..1})`, `setLimiter(m/s|null)` (a PI limiter on the throttle plus a gentle brake),
  `maxSteerAngle(v)`, `steerAngleFor/steerInputFor`, `maxLateralAccel(v, bank=0)`, `maxCornerSpeed(curv, bank)`, `accelAt(v)`,
  `brakeAt(v)` (positive), `topSpeed`, `wheelbase`, `understeerGradient`, `slipAngle` (body slip, rad, + = moving left of the heading),
  `lateralVelocity`, `yawRate`, `scraping` + `scrapePoint{x,y,z}` + `scrapeIntensity`, `engineLoad`, `clutch`, `tcsActive`, `escActive`,
  `ffb` (−1..1 self-aligning torque, + pulls the wheel left), `flipped`, `downforce`, `softContact` (AI flag), `nanResets`,
  `frozen` (a world flag: the car isn't simulated but still makes a wake). Per wheel: `wear` (0 new..1 worn), `omega`, `Fx/Fy/grip/travel`.
  `wheels[i].compression` is measured relative to the static position (+ = compressed). `latG/longG` are accelerometer (felt) values.
* `PhysicsWorld(track, {fixedDt=1/480})`: `add/remove/step(dt)`, `alpha` (accumulator fraction), `stats`, and tunables
  (`draftMaxDrag`, `leaderPenalty`, `wallK`, `wallFriction`, `carRestitution`, `softScale`, …).
* `spec`: `fuelCapacity` (55 kg), `fuelPerLap` (about 0.9 kg), `rating{topSpeed,acceleration,handling,braking,stability}`, `engine.peakPowerHp`, …
* `estimate(spec)` has the same `maxCornerSpeed/accelAt/brakeAt/maxSteerAngle/maxLateralAccel/topSpeed/wheelbase/understeerGradient`
  methods, so the AI can plan before a Vehicle exists. The Vehicle versions feed it the live mass, tyre temperature and wear, damage and draft.

## Model
**Rigid body.** The state is the CG position, quaternion (body→world; body frame = car frame: +X left, +Y up, +Z forward),
world linear velocity, world angular velocity, and a diagonal inertia (pitch 2450, yaw 2650, roll 560 kg m², scaled with mass).
Integration is semi-implicit Euler at the world's fixed 1/480 s step (8 substeps per 60 Hz frame; `Vehicle.step` splits
anything longer than 1/400 s). The gyroscopic term ω×Iω is included. Gravity acts along −Y. Body rates are clamped to
30 rad/s and 200 m/s as a safety net that normal driving never reaches. A non-finite state resets the car at rest on the track.

**Suspension (per wheel).** Raycast along the body −Y axis against the tangent plane from `track.groundAt`. The plane is
cached per wheel and re-queried every 0.45 m, and every step near the banking/apron creases, using a per-wheel `hintS`.
Travel is x = (r − d)/(Ŷ·N̂), where d is the droop-hub height above the plane. The force is
F = k(x−x₀)⁺ + damper(ẋ) + bump stop + ARB:
* static compression is built into x₀, so the static ride height is exactly `CAR.rideHeight`
* the damper is digressive above 0.12 m/s, with bump 0.32 and rebound 0.62 of critical damping
* the progressive bump stop (2.6e5·e + 1.2e7·e² N) engages 40/55 mm past static
* travel is capped and suspension force is bounded at 70 kN
* ARBs couple left and right travel (140 kN/m front, 72 kN/m rear)

The normal force Fs·N̂ and the longitudinal tyre force act at the contact patch. The lateral tyre force acts at the
roll-centre height (front 0.06 m, rear 0.22 m), and the matching geometric load transfer is added to the tyre load.
Weight transfer, pitch, roll, squat and dive therefore come out of the rigid-body dynamics. Floor, sill and roof probe
points against the ground plane (a stiff penalty spring with friction) handle bottoming and roll-overs.

**Tyres (Tire.js, Vehicle._substep).**
* Transient slip uses deflection states with backward-Euler relaxation, which is unconditionally stable:
  `defY ← (defY + Vy·h)/(1+|Vx|h/σy)` and `defX ← (defX + (ωr−Vx)h)/(1+|Vx|h/σx)`, with σy = 0.35 m and σx = 0.12 m.
  Then tanα = defY/σy and κ = defX/σx. Below 4 m/s an extra viscous term τ_d·(1−|Vx|/4)² is added, which makes the tyre
  a damped spring at standstill (a parked car stays parked on a 14° banking).
* Combined slip uses the similarity method. With sx = κ/κp(Fz) and sy = tanα/tanαp(Fz), s = |(sx, sy)| and
  F = μ(Fz)·Fz·f(s), giving Fx = μx·Fz·f(s)·sx/s and Fy = −μy·Fz·f(s)·sy/s. The result is clamped to the friction ellipse.
* f(s) = sin(C·atan(Bs − E(Bs − atan Bs))) with C = 1.45, E = 0.3, and B solved so that the peak f(1) = 1. Slides keep
  80–85 %, so breakaway is progressive and catchable.
* Peak slip is 6.0° and κ = 0.09 at Fz₀ = 4 kN, and grows with load (+18 % per Fz₀).
* μ = μ₀·axle balance·surface grip (`groundAt().grip`)·(1 − 0.12(Fz/Fz₀ − 1))·temperature·wear·damage, with
  μ₀ = 1.62 lateral and 1.68 longitudinal.
* Rubber friction fades by up to 28 % with sliding speed once the patch is fully sliding (s > 0.9…2.6, v_slide 2…16 m/s).
  Locked or spun tyres slide on instead of tripping the car on the banking.
* Temperature: C·dT/dt = 0.10·P_slip + 0.6·P_roll − (25 + 8.5√V)(T − 32 °C), with C = 9 kJ/K and
  P_slip = |Fx(ωr−Vx)| + |Fy·Vy|. Grip follows a bell curve around 95 °C (×0.82 far away). New tyres start at 70 °C.
* Wear (0..1) is 1.4e-8 per joule of slip energy plus an abrasion term. It is faster above 110 °C and in dirty air.
  Grip loss reaches −15 % fully worn. The right front lasts about 55–60 laps flat out.
* Rolling resistance is Crr = 0.013, about 5.5× on grass, and acts as a wheel torque.
* Skid intensity is smoothstep(0.9, 1.7, s)·smoothstep(1, 5 m/s, v_slide).

**Driveline (Vehicle._driveline).** A velocity-level projected Gauss-Seidel solve (8 iterations) over the engine
(I = 0.16 kg m²), the clutch (capacity 1050 Nm, auto-clutch with launch slip around 4300 rpm, a lock state machine and
anti-stall), the clutch-pack LSD (preload 140 Nm plus 0.45/0.25 × input torque on power/coast), and the four brakes
(friction impulses, which also give static lock). Each wheel carries its tyre's implicit damping,
I_eff = I_w + h·r·∂Fx/∂ω, using the secant slope. The body then receives Fx = Fx₀ + ∂Fx/∂ω·Δω, which keeps wheel and body
momentum consistent and makes the stiff slip dynamics stable at every speed. Driveline efficiency is 0.90.

**Engine.** A 358 ci V8 with an unrestricted curve of 750 hp class (708 Nm peak). The tapered spacer
(restrictor 0.62 above 2.6k→6.8k rpm) gives **466 hp at 8275 rpm, 537 Nm**. Idle is 1000 rpm, the limiter cuts at
9000 rpm (140 rpm hysteresis), and closed-throttle friction is 18 + 6k + 1.25k² Nm (k = krpm). An idle governor keeps
the engine running. BSFC 0.24 kg/kWh: fuel mass is burnt and reduces the car's mass and inertia.

**Gearbox.** 2.25 / 1.62 / 1.27 / 1.00, reverse −2.90, final drive 3.50. Shifts take 0.22 s with torque cut and the clutch open.
Auto-shift upshifts at the force-crossover rpm (8850). It downshifts for lugging, under braking, and for kick-down when it
gives at least 12 % more wheel force. It holds the gear at |latG| > 0.75 on part throttle. Minimum intervals and
hysteresis prevent hunting. Manual `shiftUp/shiftDown` work on the rising edge, and 1 ↔ N ↔ R works at low speed.

**Aero.** Drag is ½ρ·CdA·(1 + 1.8 sin²β)·|v|v at the 0.55 m centre of pressure, with CdA = 0.655 m², ρ = 1.2.
Downforce is ½ρ·ClA·vf², with ClA = 1.25 m² and 43 % front. It is ride-height sensitive (front ±35 %/rh, stalls when
very high), turns into a small lift when travelling backwards or sideways (roof flaps), and is applied at the axles.
Damage costs up to +7 % drag and −28 % front downforce.

**Drafting (PhysicsWorld).** Cars are sorted by s. For each follower and each leader ahead within 46 m:
* the bumper gap is g, and the lateral wake factor is 1 inside 0.35 of the wake half-width, falling to 0 at
  1.25 car widths (a wake about 2.5 car widths wide)
* the longitudinal factor is 1 for g < 9 m, falling to 0 at 40 m as (1 − (g−9)/31)^1.6
* the follower must be aligned with the leader (cos > 0.8), and the effect scales with the leader's speed above 15 m/s
* several leaders combine multiplicatively, giving `drafting` 0..1

The follower then gets drag ×(1 − 0.33·d) and front downforce ×(1 − 0.30·d), so dirty air makes it push. The leader gets
+3.5 % drag when a car is within 3 m (fading to 0 at 10 m). Bump-drafting happens through real contact.

**Walls.** Twelve perimeter probe points at CG height use `track.wallContact` with refN = the car's n (pit wall sides).
There is a cheap reject based on the car's lateral extent across the track. The contact is a compliant SAFER barrier:
F = K·d(1 + d/0.08) − C·v_n, with K = 2.2 MN/m and C = 32 kNs/m per point, plus Coulomb friction μ = 0.42 along the
wall. Normal and friction are projected into the body plane, so a vertical wall gives no artificial roll kick on the
banking. A rigid backstop at 0.22 m depth prevents tunnelling. Because of the compliance a 15° hit "rear-slaps" and the
car ends up along the wall instead of spinning off a rigid corner impulse.

**Car-car.** OBB vs OBB SAT in the plane of the averaged body-up vector. The contact point is the incident box's deepest
vertex, or the midpoint of the clipped overlap for parallel edges, at the cars' mean CG height. The impulse uses full
rigid-body effective mass at the contact (so hits spin cars), restitution 0.1 above 1 m/s, friction 0.3, and a
mass-weighted positional correction. Broadphase is by s order, so only neighbours are tested. If both cars have
`softContact === true` (AI vs AI), the impulse is ×0.35 and damage ×0.3, while friction and separation are unchanged.
Damage is energy above 3–4 kJ divided by 330 kJ, split front/rear/left/right by contact location and scaled by
`options.damageScale`. Penalties are mild: aero, a toe pull of up to 0.6°, grip −6 % per side, power −10 % for heavy front damage.

**Driver aids.**
* ABS: per wheel, releases pressure when normalised braking slip exceeds 1.08, or when combined slip exceeds 1.15 while braking.
* TCS: throttle factor driven by rear normalised slip.
* Stability control: brakes the outer front plus a throttle cut when rear slip exceeds peak, and brakes the inner rear
  plus a throttle cut on heavy understeer.
* Steering assist: a speed-sensitive lock of L·a_lat,max/v² + 0.9·αpeak, plus gentle automatic counter-steer toward the
  front-axle velocity direction once the rear slips past peak.
* Auto-shift.

Brake bias is 64 % front with 5200 Nm total, so the rears never lock first. A 0.05 s hydraulic lag smooths the brake.
The handbrake applies 2600 Nm to each rear wheel. The steering rack slews at 3.2 rad/s.

**InputShaper.**
* Keyboard: throttle and brake ramp (7–12 /s); steering approaches the key target at 4.5 → 1.7 /s depending on speed
  and returns at 6.5 /s; full lock is reduced at speed.
* Gamepad: 8 % deadzone, curve exponent 1.5, 35 ms smoothing, trigger deadzones.
* Wheel: passed through.
* Holding the brake at a standstill selects reverse (brake then acts as reverse throttle).

## perf → spec mapping (buildSpec)
| perf | maps to |
|---|---|
| power | engine torque × power |
| mass | dry mass and inertias |
| grip | μ (lateral and longitudinal) |
| drag | CdA |
| downforce | ClA |
| brake | brake torque |
| agility | yaw inertia × agility^-1.4, steering lock ×√agility, rack speed, front grip +35 %·Δ, rear −15 %·Δ, aero balance forward |
| stability | rear grip +25 %·Δ, softer rear bar, aero balance rearward, lower CG |

The archetype sets the body box, plus a tall-wing centre of pressure for the Superbird. `rating` comes from the analytic
estimator: top speed, 0-100 mph point-mass time, lateral g at 45 m/s, braking g, and stability. It is mapped linearly
around 62 for the baseline, then clamped to 0–100.

## Calibration (measured by tests/physics.test.mjs, baseline car)
| target | measured |
|---|---|
| 0-60 mph 3.6–4.4 s | **4.27 s** |
| 0-100 mph 8–10.5 s | **8.53 s** |
| solo top speed 195–205 mph | **201.0 mph** (89.8 m/s, at the power peak in 4th) |
| draft ≥ +4 mph | **+11.8 mph** at a 3 m gap (reaches the 213.8 mph 4th-gear limiter), +6.7 at 25 m, 0 at 45 m; leader +3.5 % drag |
| 60→0 mph with ABS 34–42 m | **36.1 m** (brake-torque limited at about 1.0 g; no lock-up without ABS in a straight line) |
| flat skidpad R100 1.4–1.7 g | **1.50 g** (1.52 g at R300 / 67 m/s; the estimator agrees within 1 %) |
| LAIS lap 39–43 s | **39.1–39.2 s** (184 mph average) flat out on the n = −4 line, no wall contact |
| turns | ≥ 81 m/s; turn limit 88.7 m/s vs 84.3 m/s driven (5 % speed, about 10 % lateral margin) |
| banking does work | tyre lateral force 29.3 kN = m(v²κ·cosφ − g·sinφ) (flat would need 33.6 kN); right-side springs compressed 29/35 mm vs 15/22 mm left |
| lift / brake 0.6 / full brake / jink mid-turn and on the 11° front stretch at 85 m/s | composed, maximum body slip 2–6° |
| drift | a 22° handbrake slide is caught by counter-steer in 1.1 s (aids off); with steer assist + stability the car catches it alone in 1.6 s; uncorrected it spins (86°) |
| power oversteer | aids off, full throttle at 18 m/s on R45: rear slip ratio 0.84 → spin; with TCS 0.08 and 3° |
| parked | creep 3e-18 m/s on flat ground and 3e-4 m/s (0 mm moved) on the 14° banking with brakes; loads exactly 52/48, L/R 50.00 % |
| wall 85 m/s @ 15° | 69 % of speed kept, about 26 m/s normal impact, ends parallel to the wall (yaw rate 0.06), tilt 0.6°, damage right 0.28 / front 0.13 / rear 0.15 |
| rear-end +3 m/s | leader 30 → 31.2 m/s, follower 33 → 31.1 m/s; momentum conserved within drag losses; a rear-quarter hit gives 1.2 rad/s yaw |
| tunnelling | none at 90 m/s / 45° into a wall, or in a 60 m/s car-car hit |
| 10 simulated minutes of random driving | no NaN, max ω 2.4 rad/s, about 3.3 s wall time |
| energy | a coasting car never gains energy; a car dropped from 0.6 m bounces lower and settles |
| tyres / fuel after 3 laps | temperatures 64/99/67/98 °C (FL/FR/RL/RR), right front wears about 0.017 per lap, fuel about 0.95 kg per lap |
| performance | 40 cars at 60 Hz: **about 2.9–3.6 ms/frame** in Node (about 10 µs per car-substep) |

## Known simplifications and weaknesses
* **Power vs targets.** The brief asked for a 750-hp class engine and also for 0-100 mph in 8–10.5 s with a 195–205 mph
  top speed. Those are only physically compatible with about 460–480 hp at the crank and a low-drag body. The engine is
  therefore the 750-hp curve run through a tapered spacer (`spec.engine.restrictor = 0.62`; set it to 1 for an
  unrestricted 750 hp, roughly 0-100 in 7 s). This matches NASCAR superspeedway practice.
* Brakes are torque-limited to about 1.0 g to meet the 60→0 target, so straight-line lock-ups only happen on low grip
  or while cornering. ABS matters mostly in combined braking and cornering, and on grass.
* The wheels are massless: no wheel hop, and no tyre vertical stiffness separate from the spring. There is no camber or
  stagger, and the setup is symmetric (no left-side weight), so lateral load transfer on the 1.66 m track is high.
* The Magic Formula curve is a normalised similarity model (one shape for both directions), not full Pacejka '94 with
  per-axis coefficients. There's no pneumatic-trail model beyond the simple FFB estimate.
* Aero is a lumped coefficient model with simple ride-height and yaw terms; there's no side force from the leader's wake
  beyond reduced drag and front downforce (no side-draft). The leader penalty follows the brief; in reality, a close
  follower slightly *helps* the leader.
* Car-car contact uses sharp OBBs at CG height with one contact per pair per substep. Wall contact probes 12 perimeter
  points at CG height (no ride-up or climbing).
* Damage is cosmetic-plus-mild-penalty; there's no mechanical failure model.
* The estimator ignores yaw-moment equilibrium details and tyre temperature distribution beyond per-axle averages. It is
  within 1–12 % of the simulation in the tests.
