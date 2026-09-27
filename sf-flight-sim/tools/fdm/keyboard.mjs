// End-to-end keyboard test in Node: real core/input.js Input (on a minimal EventTarget
// window), real manager update()/fixedUpdate() ordering, C172 takeoff -> climb -> AP -> input.
//   node tools/fdm/keyboard.mjs
import { makeEngine, makeManager, groundSpawn, KT, FPM, fmt } from './harness.mjs';
globalThis.window = new EventTarget();
const canvas = new EventTarget(); canvas.focus = () => {}; canvas.setPointerCapture = () => {}; canvas.releasePointerCapture = () => {};
const { Input } = await import('../../src/core/input.js');
const input = new Input(canvas);
const key = (code, down, shift = false) => { const e = new Event(down ? 'keydown' : 'keyup'); Object.assign(e, { code, shiftKey: shift, altKey: false, repeat: false }); window.dispatchEvent(e); };
const eng = makeEngine({ turbulence: 0.15, wind: [2, 0, 1] });
eng.input = input;
const mgr = makeManager(eng);
const pl = mgr.spawn(process.argv[2] || 'c172', groundSpawn(298, 0.333));
const s = pl.state, r = {};
// one frame = input.update, fixed steps, systems update, input.endFrame (like engine.frame at 120 fps)
const step = (n) => { for (let i = 0; i < n; i++) { input.update(); mgr.fixedUpdate(1 / 120); mgr.update(1 / 120); input.endFrame(); if (s.crashed) break; } };
const tap = (code, shift = false) => { if (shift) key('ShiftLeft', true, true); key(code, true, shift); step(1); key(code, false, shift); if (shift) key('ShiftLeft', false); step(1); };
r.spawn = `g ${fmt(s.gLoad, 2)} pb ${s.controls.parkingBrake}`;
key('ShiftLeft', true, true); key('KeyW', true, true); step(3); key('KeyW', false, true); key('ShiftLeft', false); step(1);
r.shiftW = `thr ${s.controls.throttle} pb ${s.controls.parkingBrake}`;
const x0 = s.position.clone(); let n = 0;
const vr = pl.fdm.cfg.speeds.vr;
while (s.ias < vr && n < 120 * 80) { step(12); n += 12; }
r.vr = `t ${fmt(n / 120, 1)} s, ${fmt(s.position.distanceTo(x0), 0)} m, hdg dev ${fmt(s.heading - 298, 1)}`;
key('ArrowDown', true); let k = 0; while (s.pitch < (pl.typeId === 'c172' ? 8 : 10) && k < 900) { step(1); k++; } key('ArrowDown', false);
r.rotate = `held ${fmt(k / 120, 2)} s -> pitch ${fmt(s.pitch, 1)}`;
step(120 * 25);
r.climb = `agl ${fmt(s.agl, 0)} ias ${fmt(s.ias / KT, 0)} vs ${fmt(s.vs / FPM, 0)} fpm pitch ${fmt(s.pitch, 1)} roll ${fmt(s.roll, 1)} mode ${s.fcsMode} ${s.crashed ? 'CRASH ' + s.crashed.reason : ''}`;
tap('KeyG'); tap('KeyV'); step(120 * 12);
r.flaps = `flaps ${s.controls.flaps} pos ${fmt(s.controls.flapsPos, 2)} gear ${s.controls.gear}`;
tap('KeyZ'); step(120 * 20);
r.ap = `on ${s.controls.autopilot.on} alt ${fmt(s.altitude / 0.3048, 0)}/${fmt(s.controls.autopilot.altitude / 0.3048, 0)} ft hdg ${fmt(s.heading, 1)}/${s.controls.autopilot.heading}`;
key('ArrowRight', true); step(90); key('ArrowRight', false); step(120 * 4);
r.input = `ap ${s.controls.autopilot.on} roll ${fmt(s.roll, 1)} (bank hold)`;
key('ArrowLeft', true); step(90); key('ArrowLeft', false); step(120 * 6);
r.level = `roll ${fmt(s.roll, 1)} pitch ${fmt(s.pitch, 1)}`;
tap('KeyL'); tap('KeyL', true); tap('KeyE', true); step(120 * 4);
r.misc = `landing ${s.lights.landing} nav ${s.lights.nav} running ${s.engine.running} rpm ${fmt(s.engine.rpm, 0)}`;
tap('KeyE', true); step(120 * 4);
r.restart = `running ${s.engine.running} rpm ${fmt(s.engine.rpm, 0)} ${s.crashed ? 'CRASH ' + s.crashed.reason : ''}`;
tap('KeyR', true);
r.reset = `type ${mgr.player.typeId} onGround ${mgr.player.state.onGround} ias ${fmt(mgr.player.state.ias, 1)}`;
for (const [k2, v] of Object.entries(r)) console.log(k2.padEnd(8), v);
