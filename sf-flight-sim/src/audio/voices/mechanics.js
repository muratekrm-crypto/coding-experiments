// Moving parts: landing-gear hydraulics (jets) with door/airflow rumble and lock clunks, flap
// motor (C172: the distinctive electric "zzzz"; jets: hydraulic hum) with a stop clunk, speedbrake
// deploy/stow thunks. Driven by the rate of change of gearPosition / flaps / speedbrake; when the
// flight model only reports gearDown (no transit), aircraft:gear events start a timed transit.
import { Voice, gain, filter } from '../voice.js';
import { clamp } from '../curves.js';

const GEAR_TRANSIT_S = { turbofan: 7, fighter: 4.5, piston: 0 };

export class MechanicsVoice extends Voice {
  constructor(engine, dest) {
    super(engine, dest, 'mechanics');
    this.prev = { gear: 0, flaps: 0, sb: 0, init: false };
    this.gearMotor = 0;
    this.flapMotor = 0;
    this.flapRun = 0;
    this.gearTimer = 0;
    this.gearTimerDown = true;
  }

  build() {
    const ac = this.ac;
    this.gearGain = gain(ac, 0, this.out);
    this.gearBP = filter(ac, 'bandpass', 620, 1.4, this.gearGain);
    this.doorGain = gain(ac, 0, this.out);
    this.doorBP = filter(ac, 'bandpass', 260, 0.9, this.doorGain);
    this.flapGain = gain(ac, 0, this.out);
    this.flapBP = filter(ac, 'bandpass', 950, 0.8, this.flapGain);
    this.grindGain = gain(ac, 0, this.out);
    this.grindBP = filter(ac, 'bandpass', 2600, 5, this.grindGain);
  }

  start(f) {
    const bank = this.engine.bank;
    this.gearOsc = this.osc('sawtooth', 330, this.gearBP);
    this.loop(bank.pink(), this.doorBP);
    this.flapOsc = this.osc(bank.wave('motor', 24), f.type === 'piston' ? 150 : 400, this.flapBP);
    this.loop(bank.white(), this.grindBP);
  }

  /** Called by the engine on aircraft:gear when the flight model has no gear transit. */
  startGearTimer(down, type) {
    const t = GEAR_TRANSIT_S[type] ?? 0;
    if (t > 0) {
      this.gearTimer = t;
      this.gearTimerDown = down;
    }
  }

  /** Forget the previous positions (aircraft change / reset: no spurious clunks). */
  reset() {
    this.prev.init = false;
    this.gearTimer = 0;
  }

  /** Detects motion and fires clunks; returns the activity used for sleeping. */
  _track(f, dt) {
    const p = this.prev;
    if (!p.init) {
      p.gear = f.gearPos;
      p.flaps = f.flaps;
      p.sb = f.speedbrake;
      p.init = true;
    }
    const shots = this.engine.oneShots;
    const dest = this.dest;
    let gearRate = dt > 0 ? (f.gearPos - p.gear) / dt : 0;
    if (this.gearTimer > 0) {
      this.gearTimer -= dt;
      gearRate = this.gearTimerDown ? 0.2 : -0.2;
      if (this.gearTimer <= 0) shots.clunk(dest, this.gearTimerDown ? 0.8 : 0.55, true);
    }
    if (f.retractable && dt > 0) {
      if (p.gear < 0.995 && f.gearPos >= 0.995) shots.clunk(dest, 0.8, true); // down & locked
      if (p.gear > 0.005 && f.gearPos <= 0.005) shots.clunk(dest, 0.55, true); // up-lock
    }
    const flapRate = dt > 0 ? (f.flaps - p.flaps) / dt : 0;
    const flapMoving = Math.abs(flapRate) > 0.004;
    if (flapMoving) this.flapRun += dt;
    else if (this.flapRun > 0.25) {
      shots.clunk(dest, f.type === 'piston' ? 0.25 : 0.35, false);
      this.flapRun = 0;
    } else this.flapRun = 0;
    if (dt > 0) {
      if (p.sb < 0.95 && f.speedbrake >= 0.95) shots.clunk(dest, 0.25, false);
      if (p.sb > 0.05 && f.speedbrake <= 0.05) shots.clunk(dest, 0.22, false);
    }
    p.gear = f.gearPos;
    p.flaps = f.flaps;
    p.sb = f.speedbrake;
    const k = 1 - Math.exp(-dt / 0.12);
    this.gearMotor += ((f.retractable && Math.abs(gearRate) > 0.01 ? 1 : 0) - this.gearMotor) * k;
    this.flapMotor += ((flapMoving ? 1 : 0) - this.flapMotor) * k;
    this.gearRate = gearRate;
  }

  tick(f, dt) {
    if (!f.crashed) this._track(f, dt);
    super.tick(f, dt);
  }

  level() {
    return Math.max(this.gearMotor, this.flapMotor);
  }

  apply(f) {
    const piston = f.type === 'piston';
    const q = clamp(f.qNorm, 0, 2);
    const gearDir = this.gearRate > 0 ? 1 : 0.96;
    this.set(this.gearOsc.frequency, 320 * gearDir * (1 + 0.06 * this.gearMotor), 0.3);
    this.set(this.gearGain.gain, this.gearMotor * 0.07, 0.08);
    this.set(this.doorGain.gain, this.gearMotor * (0.05 + 0.25 * q), 0.15);
    const fBase = piston ? 150 : 400;
    this.set(this.flapOsc.frequency, fBase * (1 - 0.07 * q) * (this.flapMotor > 0.5 ? 1 : 0.92), 0.15);
    this.set(this.flapGain.gain, this.flapMotor * (piston ? 0.09 : 0.05), 0.06);
    this.set(this.grindGain.gain, this.flapMotor * (piston ? 0.05 : 0.015), 0.06);
    this.set(this.out.gain, 1, 0.05);
  }
}
