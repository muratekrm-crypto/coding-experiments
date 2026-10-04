// Flight model public API (owner: flight agent). Contract: CONTRACTS.md "Flight model".
//
//   import { AIRCRAFT, createFlightSim, createInput } from './flight/index.js'
//
//   AIRCRAFT                      { c172, b737, fa18 } frozen configs (aircraft-configs.js)
//   createFlightSim({config, world, bus, settings}) -> { state, reset(spawn), update(dt, controls) }
//   createInput(ctx)              -> { controls, bindings, update(dt), reset(state), setAxisOverride, trigger, … }
export { AIRCRAFT, CONSTANTS } from './aircraft-configs.js';
export { createFlightSim, ditchReason, SUBSTEP } from './sim.js';
export { createInput, BINDINGS, KEYMAP, GAMEPAD_BINDINGS } from './input.js';
