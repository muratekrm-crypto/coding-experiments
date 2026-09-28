// Browser smoke test body for tools/shot.mjs --eval (engine, sim, THREE in scope): keyboard takeoff in the real
// engine systems. Emulates the engine frame loop without rendering (input.update -> fixedUpdate x2 -> update -> endFrame).
const e = engine, a = e.aircraft, P = a.player, S = P.state, KT = 0.514444, FT = 0.3048;
const key = (type, code, shift = false) => window.dispatchEvent(new KeyboardEvent(type, { code, shiftKey: shift, bubbles: true }));
const frame = (dt = 1 / 60) => {
  e.input.update(); e.touch.update();
  e._acc += dt; while (e._acc >= 1 / 120) { for (const s of e.systems) if (s.fixedUpdate) e._safe(s, 'fixedUpdate', 1 / 120, e.time.simTime); e.time.simTime += 1 / 120; e._acc -= 1 / 120; }
  e.time.alpha = e._acc * 120;
  for (const s of e.systems) if (s.update && s.name !== 'ui' && s.name !== 'audio') e._safe(s, 'update', dt, e.time.t += dt);
  e.input.endFrame();
};
const run = (sec, fn) => { for (let i = 0; i < sec * 60; i++) { if (fn && fn() === false) break; frame(); } };
const log = [];
const snap = (tag) => log.push({ tag, t: +S.simTime.toFixed(1), ias: +(S.ias / KT).toFixed(1), agl: +(S.altitudeAGL / FT).toFixed(0), vs: +(S.verticalSpeed / 0.00508).toFixed(0), pitch: +S.pitch.toFixed(1), roll: +S.roll.toFixed(1), hdg: +S.heading.toFixed(1), thr: +S.throttle[0].toFixed(2), pb: S.parkingBrake, gnd: S.onGround, crash: S.crashReason, ap: S.autopilot });
e.setPaused(false);
snap('start');
key('keydown', 'ShiftLeft', true); key('keydown', 'KeyB', true); frame(); key('keyup', 'KeyB', true);
key('keydown', 'PageUp', true); frame(); key('keyup', 'PageUp', true); key('keyup', 'ShiftLeft', false);
run(3); snap('power');
run(60, () => S.ias < (P.flightModel.cfg.speeds.vr) * KT);
snap('vr');
key('keydown', 'ArrowDown');
run(12, () => S.onGround || S.altitudeAGL < 3 * FT);
run(4);                                     // keep holding the key 4 s after liftoff (protection must keep it safe)
key('keyup', 'ArrowDown');
snap('liftoff+4s');
run(20); snap('climb20s');
key('keydown', 'KeyA'); frame(); key('keyup', 'KeyA');
run(15); snap('ap15s');
key('keydown', 'ArrowLeft'); run(1.5); key('keyup', 'ArrowLeft'); run(5); snap('afterRollInput');
return { log, stepUs: +a.perf.stepUs.toFixed(0), errors: e.errors.length, toastsOk: true };
