// Pilot input: keyboard (physical codes, see ARCHITECTURE §10), gamepad (standard mapping)
// and on-screen touch controls (engine.input.virtual) -> smoothed pilot commands.
//
// Keyboard axes ramp while a key is held (short taps give small inputs, holding gives full
// deflection) and auto-centre when released; a mild expo curve gives finer control near
// neutral. Analog sources (gamepad stick / touch) are used directly with a dead-zone,
// expo and a light low-pass filter. Discrete actions are collected in `actions`.

import { clamp, moveToward } from '../fdm/util.js';

const expo = (v, k) => v * (1 - k + k * v * v);
function dz(v, d = 0.1) { const a = Math.abs(v); return a < d ? 0 : Math.sign(v) * (a - d) / (1 - d); }

export class PilotInput {
  constructor() {
    this.pitch = 0; this.roll = 0; this.yaw = 0;   // shaped outputs -1..1 (+ nose up / roll right / nose right)
    this._kp = 0; this._kr = 0; this._ky = 0;      // raw keyboard ramps
    this._ap = 0; this._ar = 0; this._ay = 0;      // filtered analog
    this.throttle = 0;
    this.brakes = 0;
    this.trim = 0;              // held trim command: +1 nose up, -1 nose down
    this.pitchHeld = false; this.rollHeld = false; this.yawHeld = false;
    this.source = 'keyboard';   // last active source: keyboard | gamepad | touch
    this.actions = [];
    this.enabled = true;
  }

  reset(throttle = 0) {
    this.pitch = this.roll = this.yaw = 0;
    this._kp = this._kr = this._ky = this._ap = this._ar = this._ay = 0;
    this.throttle = throttle; this.brakes = 0; this.trim = 0; this.actions.length = 0;
  }

  /** Per rendered frame. `input` = engine.input, `invertPitch` from settings. */
  update(dt, input, { invertPitch = false, crashed = false } = {}) {
    this.actions.length = 0;
    if (!input) return;
    const shift = input.shift || input.isDown('ShiftLeft') || input.isDown('ShiftRight');
    // Reset works even with flight keys suspended while crashed (crash overlay).
    if (input.pressed('KeyR') && shift && (input.flightEnabled || crashed)) this.actions.push('reset');
    this.enabled = input.flightEnabled !== false;
    if (!this.enabled) {
      // Flight keys suspended (menu / free camera): stick & pedals centre, levers stay put.
      const d = 3 * dt;
      this._kp = moveToward(this._kp, 0, d); this._kr = moveToward(this._kr, 0, d); this._ky = moveToward(this._ky, 0, d);
      this._ap = moveToward(this._ap, 0, d); this._ar = moveToward(this._ar, 0, d); this._ay = moveToward(this._ay, 0, d);
      this.pitch = expo(this._kp, 0.5) + this._ap; this.roll = expo(this._kr, 0.4) + this._ar; this.yaw = this._ky + this._ay;
      this.pitchHeld = this.rollHeld = this.yawHeld = false;
      this.brakes = moveToward(this.brakes, 0, 6 * dt); this.trim = 0;
      return;
    }
    const down = (c) => input.isDown(c);
    const pr = (c) => input.pressed(c);

    // ---- discrete actions
    if (pr('KeyG')) this.actions.push('gear');
    if (pr('KeyF')) this.actions.push('flapsDown');
    if (pr('KeyV')) this.actions.push('flapsUp');
    if (pr('Space') && shift) this.actions.push('parkingBrake');
    if (pr('KeyB')) this.actions.push('spoilers');
    if (pr('KeyZ')) this.actions.push('autopilot');
    if (pr('KeyL')) this.actions.push(shift ? 'navLights' : 'landingLights');
    if (pr('KeyE') && shift) this.actions.push('engine');

    // ---- keyboard axes (ramped)
    const inv = invertPitch ? -1 : 1;
    const kp = ((down('ArrowDown') ? 1 : 0) - (down('ArrowUp') ? 1 : 0)) * inv;
    const kr = (down('ArrowRight') ? 1 : 0) - (down('ArrowLeft') ? 1 : 0);
    const ky = (down('KeyD') ? 1 : 0) - (down('KeyA') ? 1 : 0);
    const ramp = (v, t, rin, rout) => {
      if (t === 0) return moveToward(v, 0, rout * dt);
      const rate = v !== 0 && Math.sign(v) !== Math.sign(t) ? rin + rout : rin;
      return moveToward(v, t, rate * dt);
    };
    this._kp = ramp(this._kp, kp, 1.5, 2.6);
    this._kr = ramp(this._kr, kr, 2.2, 3.2);
    this._ky = ramp(this._ky, ky, 2.5, 3.5);

    // ---- analog: gamepad + touch
    const gp = input.gamepad;
    const vt = input.virtual && input.virtual.active ? input.virtual : null;
    let ap = 0, ar = 0, ay = 0, analog = false, src = null;
    if (gp) {
      const ax = gp.axes || [];
      const gx = dz(ax[0] || 0, 0.1), gy = dz(ax[1] || 0, 0.1);
      const b = gp.buttons || [];
      const gyaw = (b[5] || 0) - (b[4] || 0);
      if (gx || gy || gyaw) { ar = gx; ap = gy * inv; ay = gyaw; analog = true; src = 'gamepad'; }
      if (gp.pressed(0)) this.actions.push('gear');
      if (gp.pressed(2)) this.actions.push('flapsDown');
      if (gp.pressed(3)) this.actions.push('flapsUp');
      const thr = (b[7] || 0) - (b[6] || 0);
      if (Math.abs(thr) > 0.05) { this.throttle = clamp(this.throttle + thr * 0.6 * dt, 0, 1); this.source = 'gamepad'; }
    }
    if (vt) {
      const tp = dz(vt.pitch || 0, 0.05), tr = dz(vt.roll || 0, 0.05), ty = dz(vt.yaw || 0, 0.05);
      if (tp || tr || ty) { ap = tp; ar = tr; ay = ty; analog = true; src = 'touch'; }
      if (typeof vt.throttle === 'number') this.throttle = moveToward(this.throttle, clamp(vt.throttle, 0, 1), 1.5 * dt);
    }
    const k = 1 - Math.exp(-dt / 0.05);
    this._ap += (expo(ap, 0.45) - this._ap) * k;
    this._ar += (expo(ar, 0.35) - this._ar) * k;
    this._ay += (ay - this._ay) * k;

    // ---- merge: held keys win, else analog, else the auto-centring keyboard value
    this.pitchHeld = kp !== 0 || Math.abs(ap) > 0;
    this.rollHeld = kr !== 0 || Math.abs(ar) > 0;
    this.yawHeld = ky !== 0 || Math.abs(ay) > 0;
    if (kp !== 0 || kr !== 0 || ky !== 0) this.source = 'keyboard';
    else if (analog) this.source = src;
    this.pitch = kp !== 0 ? expo(this._kp, 0.5) : Math.abs(ap) > 0 || Math.abs(this._ap) > 0.01 ? this._ap : expo(this._kp, 0.5);
    this.roll = kr !== 0 ? expo(this._kr, 0.4) : Math.abs(ar) > 0 || Math.abs(this._ar) > 0.01 ? this._ar : expo(this._kr, 0.4);
    this.yaw = ky !== 0 ? this._ky : Math.abs(ay) > 0 || Math.abs(this._ay) > 0.01 ? this._ay : this._ky;

    // ---- throttle (keyboard: hold W/S, Shift = full/idle)
    if (down('KeyW')) this.throttle = shift ? 1 : clamp(this.throttle + 0.45 * dt, 0, 1);
    if (down('KeyS')) this.throttle = shift ? 0 : clamp(this.throttle - 0.45 * dt, 0, 1);

    // ---- brakes (Space hold / gamepad B / touch)
    let bt = down('Space') && !shift ? 1 : 0;
    if (gp) bt = Math.max(bt, gp.buttons?.[1] || 0);
    if (vt) bt = Math.max(bt, clamp(vt.brakes || 0, 0, 1));
    this.brakes = moveToward(this.brakes, bt, 6 * dt);

    // ---- trim (T nose-down / Y nose-up, gamepad D-pad up = nose down, down = nose up)
    let tr = (down('KeyY') ? 1 : 0) - (down('KeyT') ? 1 : 0);
    if (gp) tr += (gp.buttons?.[13] > 0.5 ? 1 : 0) - (gp.buttons?.[12] > 0.5 ? 1 : 0);
    this.trim = clamp(tr, -1, 1);
  }
}
