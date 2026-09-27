// Flight model public API (owner: flight agent). Contract: CONTRACTS.md "Flight model contract".
//
//   import { AIRCRAFT, createFlightSim, createInput } from './flight/index.js'
//   const input = createInput(ctx)                       // also shares ctx.settings (wind, assist) with sims
//   const sim = createFlightSim({ config: AIRCRAFT.c172, world, bus })
//   //   optional: settings (defaults to ctx.settings seen by createInput), getWind(x, y, z, out)
//   sim.reset(spawn); sim.update(dt, input.controls); sim.state …
//
// sim.state — contract fields plus:
//   ias (m/s), mach, thrust (N), afterburner 0..1, flapsAngle (deg), trim (effective, −1..1),
//   autoTrim (assist share of trim), steering (−1..1 nosewheel), stallWarning, groundType,
//   gearCompression [m per wheel, order of config.gear.wheels], scraping (hard point sliding on
//   the ground), wind (Vector3 world m/s), time (s since reset).
// Settings read live: settings.wind {speedKt, fromDeg} (+ gusts/turbulence scaled with it),
//   settings.flightAssist (default true: bank hold, attitude hold + auto-trim, yaw damper).
// Bus events: aircraft:touchdown {verticalSpeed (m/s, negative = sinking), groundSpeed},
//   aircraft:gear {down}, aircraft:flaps {detent}, aircraft:stall {stall}.
export { AIRCRAFT } from './aircraft-configs.js';
export { createFlightSim, PHYSICS_HZ, HARD_LANDING_MS, ditchReason } from './sim.js';
export { createInput, BINDINGS, GAMEPAD_BINDINGS } from './input.js';
export { isa } from './atmosphere.js';
