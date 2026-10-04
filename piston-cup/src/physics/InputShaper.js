// InputShaper: raw keyboard / gamepad / wheel input -> smooth vehicle controls (Forza-style).
//   const shaper = new InputShaper();
//   shaper.update(raw, dt, vehicle)   // writes vehicle.input (or `out`) – call once per frame before world.step
// raw = { throttle 0..1, brake 0..1, steer -1..1 (+ = LEFT), handbrake 0..1, shiftUp, shiftDown, device?: 'keyboard'|'gamepad'|'wheel' }
//  * keyboard: throttle/brake ramp, steering ramps toward the key target with speed-dependent rate and returns to centre
//    faster; at speed a full key press asks for less lock (speed sensitivity) so digital steering stays drivable.
//  * gamepad : radial deadzone, response curve (more precision around centre), light smoothing, trigger deadzones.
//  * wheel   : passed through (only deadzone on pedals).
// Also: in automatic mode, holding brake at a standstill selects reverse (brake then acts as reverse throttle).
import { clamp } from './math.js';

export class InputShaper {
  constructor(opts = {}) {
    this.device = opts.device || null;                 // null = use raw.device
    this.steerDeadzone = opts.steerDeadzone ?? 0.08;
    this.steerCurve = opts.steerCurve ?? 1.5;
    this.triggerDeadzone = opts.triggerDeadzone ?? 0.04;
    this.keyThrottleRise = 7; this.keyThrottleFall = 10;
    this.keyBrakeRise = 6; this.keyBrakeFall = 12;
    this.state = { throttle: 0, brake: 0, steer: 0 };
    this._revHold = 0;
    this.reverse = false;
  }

  reset() { this.state.throttle = this.state.brake = this.state.steer = 0; this._revHold = 0; this.reverse = false; }

  update(raw, dt, vehicle, out) {
    out = out || (vehicle ? vehicle.input : {});
    const dev = this.device || raw.device || 'keyboard';
    const st = this.state;
    const speed = vehicle ? Math.abs(vehicle.speed) : 0;
    let thr = clamp(+raw.throttle || 0, 0, 1), brk = clamp(+raw.brake || 0, 0, 1), steer = clamp(+raw.steer || 0, -1, 1);

    if (dev === 'keyboard') {
      st.throttle += clamp(thr - st.throttle, -this.keyThrottleFall * dt, this.keyThrottleRise * dt);
      st.brake += clamp(brk - st.brake, -this.keyBrakeFall * dt, this.keyBrakeRise * dt);
      const target = steer * this._digitalLimit(speed, vehicle);
      const sameDir = target !== 0 && Math.sign(target) === Math.sign(st.steer || target) && Math.abs(target) >= Math.abs(st.steer);
      const rate = sameDir ? 4.5 - 2.8 * clamp(speed / 70, 0, 1) : 6.5;
      st.steer += clamp(target - st.steer, -rate * dt, rate * dt);
    } else if (dev === 'gamepad') {
      const dz = this.steerDeadzone;
      let a = Math.abs(steer); a = a < dz ? 0 : (a - dz) / (1 - dz);
      a = Math.pow(a, this.steerCurve) * this._digitalLimit(speed, vehicle, 0.6);
      const target = Math.sign(steer) * a;
      st.steer += (target - st.steer) * Math.min(1, dt / 0.035);
      const tdz = this.triggerDeadzone;
      st.throttle = thr < tdz ? 0 : (thr - tdz) / (1 - tdz);
      st.brake = brk < tdz ? 0 : (brk - tdz) / (1 - tdz);
    } else {
      st.steer = steer; st.throttle = thr < 0.01 ? 0 : thr; st.brake = brk < 0.01 ? 0 : brk;
    }

    // automatic reverse: hold brake at (near) standstill
    let oThr = st.throttle, oBrk = st.brake;
    if (vehicle && (!vehicle.assists || vehicle.assists.autoShift)) {
      if (!this.reverse) {
        if (speed < 0.6 && st.brake > 0.5 && st.throttle < 0.1) this._revHold += dt; else this._revHold = 0;
        if (this._revHold > 0.35) { this.reverse = true; this._revHold = 0; }
      } else if (st.throttle > 0.3 && vehicle.speed > -1.0) this.reverse = false;
      if (this.reverse) { oThr = st.brake; oBrk = st.throttle; }
    }
    out.throttle = oThr; out.brake = oBrk; out.steer = clamp(st.steer, -1, 1);
    out.handbrake = clamp(+raw.handbrake || 0, 0, 1);
    out.shiftUp = !!raw.shiftUp; out.shiftDown = !!raw.shiftDown;
    out.reverse = this.reverse;
    return out;
  }

  // Fraction of the vehicle's steering range a full digital press asks for at this speed. With the vehicle's
  // steering assist on, maxSteerAngle is already speed-sensitive, so only a mild reduction is applied.
  _digitalLimit(speed, vehicle, strength = 1) {
    if (vehicle && vehicle.assists && vehicle.assists.steerAssist) return 1 - 0.15 * strength * clamp(speed / 80, 0, 1);
    if (vehicle && vehicle._est) {
      const lock = vehicle.spec.steer.lock;
      const want = Math.min(lock, 1.6 * vehicle._est.maxSteerAngle(speed));
      return 1 - strength * (1 - want / lock);
    }
    return 1 - 0.75 * strength * clamp(speed / 60, 0, 1);
  }
}
