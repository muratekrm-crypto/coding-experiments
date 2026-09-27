// Flight model public API (see CONTRACTS.md "Flight model").
//
//   import { AIRCRAFT, createFlightSim, createInput } from './flight/index.js'
//   const sim = createFlightSim({ config: AIRCRAFT.c172, world, bus, settings });
//   sim.reset(spawn);                 // ground spawn: resting on the gear; airborne: trimmed level flight
//   sim.update(dt, input.controls);   // variable dt (≤ 0.1 s), internal substeps ≤ 1/240 s
//   sim.state                         // mutated in place (position, quaternion, airspeed, …)
export { AIRCRAFT } from './aircraft-configs.js';
export { createFlightSim } from './sim.js';
export { createInput, BINDINGS, BINDING_GROUPS, GAMEPAD_BINDINGS } from './input.js';
