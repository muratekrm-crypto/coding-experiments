// Headless keyboard test (agent P): real core/input.js + controls/ + FlightModel, emulating the engine frame loop
// (input.update -> aircraft.update (controls) -> fixedUpdate x2 (controls.fixed + fm.step) -> input.endFrame) at 60 fps.
//   node tools/P/test-keyboard.mjs [c172p|a320|f16]
import { Input } from '../../src/core/input.js';
import { Emitter } from '../../src/core/events.js';
import { FlightControls } from '../../src/aircraft/controls/index.js';
import { makeWorld, makeAircraft, runwaySpawn, KT, FT, fmt } from './harness.mjs';

const id = process.argv[2] || 'c172p';
globalThis.window = new EventTarget();
const canvas = new EventTarget();
const input = new Input(canvas);
const toasts = [];
const events = new Emitter(); events.on('toast', (t) => toasts.push(t.text));
const engine = { input, events, settings: { get: () => undefined } };
const world = makeWorld({ hdg: 28 });
const fm = await makeAircraft(id, world);
const controls = new FlightControls(engine);
fm.spawn(runwaySpawn(world));
controls.reset(fm);
const player = { lights: { nav: true, beacon: true, strobe: true, landing: true, taxi: true, logo: false } };
const key = (type, code, shift = false) => { const e = new Event(type); Object.assign(e, { code, shiftKey: shift, altKey: false, repeat: false, preventDefault() {} }); window.dispatchEvent(e); };
const S = fm.state;
let t = 0;
const frame = () => {
  input.update();
  controls.update(1 / 60, fm); controls.applyActions(fm, player);
  for (let i = 0; i < 2; i++) { controls.fixed(1 / 120, fm); fm.step(1 / 120); }
  input.endFrame(); t += 1 / 60;
};
const run = (sec, until) => { for (let i = 0; i < sec * 60; i++) { if (until && until()) break; frame(); } };
const log = (tag) => console.log(tag.padEnd(12), 't', fmt(t), 'ias', fmt(S.ias / KT), 'agl', fmt(S.altitudeAGL / FT, 0), 'vs', fmt(S.verticalSpeed / 0.00508, 0), 'pitch', fmt(S.pitch), 'roll', fmt(S.roll), 'hdg', fmt(S.heading), 'alpha', fmt(S.alpha), 'thr', fmt(S.throttle[0], 2), 'crash', S.crashReason || '-');
log('start');
key('keydown', 'KeyB', true); frame(); key('keyup', 'KeyB', true);            // Shift+B: release parking brake
key('keydown', 'PageUp', true); frame(); key('keyup', 'PageUp', true);        // Shift+PageUp: full throttle
run(90, () => S.ias > fm.cfg.speeds.vr * KT); log('Vr');
key('keydown', 'ArrowDown');                                                  // hold pitch-up
run(15, () => !S.onGround && S.altitudeAGL > 3 * FT); log('liftoff');
run(6); log('held 6s');
key('keyup', 'ArrowDown');
run(20); log('hands-off 20s');
if (fm.cfg.retractableGear) { key('keydown', 'KeyG'); frame(); key('keyup', 'KeyG'); }
key('keydown', 'KeyA'); frame(); key('keyup', 'KeyA'); run(20); log('autopilot 20s');
key('keydown', 'ArrowRight'); run(2); key('keyup', 'ArrowRight'); run(10); log('roll 2s+10s');
key('keydown', 'KeyR', true); if (S.crashed) { frame(); }
console.log('toasts:', toasts.slice(0, 8).join(' | '));
