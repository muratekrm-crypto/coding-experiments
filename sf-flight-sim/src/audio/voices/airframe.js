// Airflow around the airframe: wind (band-passed pink noise whose centre rises with airspeed, plus
// high hiss), AoA buffet (low rumble with random amplitude modulation near the stall), and the
// rumble of things hanging in the airflow (gear down, flaps, speedbrake) ∝ dynamic pressure.
import { Voice, gain, filter } from '../voice.js';
import { windLevel, windCenterHz, buffetAmount, clamp } from '../curves.js';

export class AirframeVoice extends Voice {
  /** @param {AudioNode} dest airflow bus; bodyDest = structure-borne bus (buffet) */
  constructor(engine, dest, bodyDest) {
    super(engine, dest, 'airframe');
    this.mix = 1;
    this.L = { wind: 0, buffet: 0, drag: 0 }; // reused (no per-frame allocation)
    // buffet shakes the structure: the same strength inside and out (the wind balance doesn't apply)
    this.bodyOut = this.output(bodyDest ?? dest);
  }

  build() {
    const ac = this.ac;
    this.windGain = gain(ac, 0, this.out);
    this.windBP = filter(ac, 'bandpass', 600, 0.45, this.windGain);
    this.hissGain = gain(ac, 0, this.out);
    this.hissHP = filter(ac, 'highpass', 3200, 0.6, this.hissGain);
    // buffet: brown noise low-passed, gated by a slow random LFO (sign flips are fine for noise)
    this.buffGain = gain(ac, 0, this.bodyOut);
    this.buffVca = gain(ac, 0, this.buffGain);
    this.buffLP = filter(ac, 'lowpass', 75, 0.9, this.buffVca);
    this.lfoBus = gain(ac, 1);
    this.buffDepth = gain(ac, 1.6, this.buffVca.gain);
    this.lfoBus.connect(this.buffDepth);
    // gear / flaps / speedbrake rumble
    this.rumbleGain = gain(ac, 0, this.out);
    this.rumbleVca = gain(ac, 1, this.rumbleGain);
    this.rumbleLP = filter(ac, 'lowpass', 150, 0.7, this.rumbleVca);
    this.rumbleBP = filter(ac, 'bandpass', 420, 0.8, this.rumbleVca);
    this.rumbleDepth = gain(ac, 0.6, this.rumbleVca.gain);
    this.lfoBus.connect(this.rumbleDepth);
  }

  start() {
    const bank = this.engine.bank;
    this.loop(bank.pink(), this.windBP);
    this.loop(bank.white(), this.hissHP);
    this.loop(bank.brown(), this.buffLP);
    this.loop(bank.lfo(), this.lfoBus, 0.8);
    this.loop(bank.brown(), this.rumbleLP);
    this.loop(bank.pink(), this.rumbleBP);
  }

  levels(f) {
    const wind = windLevel(f.airspeed);
    const buffet = buffetAmount(f.aoa, f.aoaOnset, f.stallWarning, f.stall, f.qStall);
    const drag = clamp(f.qNorm, 0, 2.5) * (f.retractable ? f.gearPos * 0.5 : 0.08) + clamp(f.qNorm, 0, 2.5) * (f.flaps * 0.25 + f.speedbrake * 0.6);
    this.L.wind = wind;
    this.L.buffet = buffet;
    this.L.drag = drag;
    return this.L;
  }

  level(f) {
    if (f.crashed) return 0; // the wreck is at rest (frame.js zeroes the frozen airspeed/AoA too)
    const L = this.levels(f);
    return Math.max(Math.max(L.wind, L.drag) * this.mix, L.buffet);
  }

  apply(f) {
    const L = this.levels(f);
    const slip = clamp(Math.abs(f.sideslip) / 15);
    // after an impact everything ramps out over ~0.3 s (no hard cut, no airflow on the wreck)
    const k = f.crashed ? 0 : 1;
    const tau = f.crashed ? 0.1 : 0;
    this.set(this.windBP.frequency, windCenterHz(f.airspeed) * (1 + 0.25 * slip), 0.15);
    this.set(this.windGain.gain, k * L.wind * (0.55 + 0.35 * slip), tau || 0.12);
    this.set(this.hissGain.gain, k * L.wind * 0.11 * clamp(f.airspeed / 120, 0.2, 1.6), tau || 0.15);
    // buffet is structure-borne (body stem): as strong inside as outside, where the wind is turned down
    this.set(this.buffGain.gain, k * L.buffet * 1.6, tau || 0.08);
    this.set(this.rumbleGain.gain, k * L.drag * 0.24, tau || 0.15);
    this.setOuts(0.5, 0.1);
  }
}
